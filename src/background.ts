/**
 * Service worker (MV3) do Ristretto.
 *
 * Existe por um motivo central: a pagina da nova aba nao fica viva o tempo
 * todo, e mesmo aberta ela e congelada pelo Chrome quando esta em segundo
 * plano (o timer usa requestAnimationFrame, que para em abas ocultas).
 * Entao quem garante o fim do pomodoro e dos lembretes de habito e aqui:
 * chrome.alarms acorda o service worker na hora certa, mostra a notificacao
 * e toca o alarme num offscreen document.
 */

import { floatPlayerInPage } from "@/lib/float-player";
import {
  DOCK_ORIGINS,
  DOCK_STORAGE_KEY,
  defaultDockSettings,
  type DockSettings,
} from "@/lib/dock-settings";
import { translate } from "@/lib/i18n/translate";
import type { TranslationKey } from "@/lib/i18n";
import {
  LOCALE_STORAGE_KEY,
  detectLocale,
  normalizeLocale,
  type Locale,
} from "@/lib/i18n/locales";
import {
  HABITS_MIRROR_KEY,
  shouldCompleteToday,
  type HabitScheduleInfo,
} from "@/lib/habits";

const POMODORO_ALARM = "ristretto:pomodoro";
const HABIT_ALARM_PREFIX = "ristretto:habit:";
const POMODORO_NOTIFICATION_ID = "ristretto:pomodoro-notification";
const OFFSCREEN_PATH = "offscreen.html";

/** windowId de cada app aberto, para focar em vez de duplicar a janela. */
const OPEN_WINDOWS_KEY = "appWindows";
/** tabId da janela do player do YouTube, para navegar sem abrir outra. */
const YOUTUBE_TAB_KEY = "youtubeTab";
/** chave usada para guardar as dimensões da janela do player. */
const YOUTUBE_WINDOW_ID = "youtube-watch";

/** posição/tamanho da última vez que cada janela foi usada. */
const WINDOW_BOUNDS_KEY = "windowBounds";

const APP_WINDOW_SIZES: Record<string, { width: number; height: number }> = {
  todo: { width: 460, height: 620 },
  kanban: { width: 900, height: 620 },
  pomodoro: { width: 480, height: 600 },
  notepad: { width: 720, height: 620 },
  draw: { width: 1040, height: 700 },
  youtube: { width: 560, height: 660 },
  habit: { width: 480, height: 700 },
  settings: { width: 780, height: 640 },
};

const DEFAULT_WINDOW_SIZE = { width: 620, height: 600 };

/** Tamanho da área útil da tela, informado pelas páginas (ver "screen-info"). */
const SCREEN_KEY = "screen";

/**
 * Nenhuma janela deve nascer ocupando a tela inteira: o limite é uma fração
 * da área útil, e a posição é corrigida para a janela não nascer fora dela.
 */
async function fitToScreen(bounds: {
  left?: number;
  top?: number;
  width: number;
  height: number;
}) {
  const stored = await chrome.storage.session.get(SCREEN_KEY);
  const screen = stored[SCREEN_KEY] as
    | { width: number; height: number }
    | undefined;

  if (!screen?.width || !screen?.height) return bounds;

  const width = Math.min(bounds.width, Math.round(screen.width * 0.9));
  const height = Math.min(bounds.height, Math.round(screen.height * 0.9));

  const left =
    bounds.left === undefined
      ? undefined
      : Math.max(0, Math.min(bounds.left, screen.width - width));
  const top =
    bounds.top === undefined
      ? undefined
      : Math.max(0, Math.min(bounds.top, screen.height - height));

  return { left, top, width, height };
}

type PomodoroPhase = "work" | "break" | "longBreak";

interface PomodoroAlarmState {
  phase: PomodoroPhase;
  /** duracao em minutos da fase que comeca depois dessa */
  nextDuration: number;
  endsAt: number;
}

interface HabitAlarmState {
  habitId: string;
  habitName: string;
}

/** O worker não tem localStorage: o idioma vem espelhado no chrome.storage. */
async function currentLocale(): Promise<Locale> {
  try {
    const stored = await chrome.storage.local.get(LOCALE_STORAGE_KEY);
    const raw = stored[LOCALE_STORAGE_KEY];
    return (
      normalizeLocale(typeof raw === "string" ? raw : null) ?? detectLocale()
    );
  } catch {
    return detectLocale();
  }
}

const PHASE_MESSAGES: Record<
  PomodoroPhase,
  (nextDuration: number, locale: Locale) => { title: string; body: string }
> = {
  work: (nextDuration, locale) => ({
    title: translate("notif.pomodoroDone", undefined, locale),
    body: translate("notif.pomodoroDoneBody", { minutes: nextDuration }, locale),
  }),
  break: (_nextDuration, locale) => ({
    title: translate("notif.breakDone", undefined, locale),
    body: translate("notif.breakDoneBody", undefined, locale),
  }),
  longBreak: (_nextDuration, locale) => ({
    title: translate("notif.longBreakDone", undefined, locale),
    body: translate("notif.longBreakDoneBody", undefined, locale),
  }),
};

// ---------------------------------------------------------------- offscreen

let creatingOffscreen: Promise<void> | null = null;

async function ensureOffscreenDocument(): Promise<boolean> {
  if (!chrome.offscreen) return false;

  try {
    const existing = await chrome.runtime.getContexts({
      contextTypes: ["OFFSCREEN_DOCUMENT" as chrome.runtime.ContextType],
    });

    if (existing.length > 0) return true;

    if (creatingOffscreen) {
      await creatingOffscreen;
      return true;
    }

    creatingOffscreen = chrome.offscreen.createDocument({
      url: OFFSCREEN_PATH,
      reasons: ["AUDIO_PLAYBACK" as chrome.offscreen.Reason],
      justification: "Tocar o alarme do pomodoro com a aba fechada.",
    });

    await creatingOffscreen;
    creatingOffscreen = null;
    return true;
  } catch (error) {
    creatingOffscreen = null;
    console.error("[ristretto] falha ao criar offscreen document:", error);
    return false;
  }
}

async function playSoundInBackground(src: string, volume: number) {
  const ready = await ensureOffscreenDocument();
  if (!ready) return;

  try {
    await chrome.runtime.sendMessage({
      target: "offscreen",
      type: "offscreen:play",
      src,
      volume,
    });
  } catch (error) {
    console.error("[ristretto] falha ao tocar som no offscreen:", error);
  }
}

// ----------------------------------------------------------------- settings

interface StoredSettings {
  notificationsEnabled: boolean;
  pomodoroNotifications: boolean;
  habitReminders: boolean;
  notificationVolume: number;
}

const DEFAULT_SETTINGS: StoredSettings = {
  notificationsEnabled: true,
  pomodoroNotifications: true,
  habitReminders: true,
  notificationVolume: 1,
};

/**
 * As preferencias moram no localStorage da pagina (herdado do app original),
 * que o service worker nao enxerga. A pagina espelha o que importa em
 * chrome.storage.local toda vez que muda.
 */
async function getSettings(): Promise<StoredSettings> {
  try {
    const stored = await chrome.storage.local.get("settings");
    return { ...DEFAULT_SETTINGS, ...(stored.settings ?? {}) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

// ------------------------------------------------------------- notificacoes

async function showNotification(
  id: string,
  title: string,
  message: string,
  requireInteraction = false
) {
  try {
    await chrome.notifications.create(id, {
      type: "basic",
      iconUrl: chrome.runtime.getURL("icons/icon-128.png"),
      title,
      message,
      requireInteraction,
      silent: true, // o som sai pelo offscreen, com o volume configurado no app
    });
  } catch (error) {
    console.error("[ristretto] falha ao criar notificacao:", error);
  }
}

// ---------------------------------------------------------------- pomodoro

async function handlePomodoroEnd() {
  const state = (await chrome.storage.session.get("pomodoro"))
    .pomodoro as PomodoroAlarmState | undefined;

  // marca que o fim ja foi tratado aqui, para a pagina nao notificar de novo
  // quando voltar a ficar visivel e perceber que o tempo acabou
  await chrome.storage.session.set({ pomodoroHandledAt: Date.now() });
  await chrome.storage.session.remove("pomodoro");

  const settings = await getSettings();
  if (!settings.notificationsEnabled || !settings.pomodoroNotifications) return;

  const phase = state?.phase ?? "work";
  const locale = await currentLocale();
  const { title, body } = PHASE_MESSAGES[phase](state?.nextDuration ?? 5, locale);

  await showNotification(
    POMODORO_NOTIFICATION_ID,
    title,
    body,
    phase === "work"
  );
  await playSoundInBackground("/sounds/alarm.mp3", settings.notificationVolume);
}

async function handleHabitReminder(alarmName: string) {
  const key = `habit:${alarmName}`;
  const stored = await chrome.storage.session.get(key);
  const state = stored[key] as HabitAlarmState | undefined;
  if (!state) return;

  const settings = await getSettings();
  if (!settings.notificationsEnabled || !settings.habitReminders) return;

  // O alarme é diário; quem decide se o hábito é pra hoje (frequência semanal,
  // dias customizados, meta já batida) é a mesma regra que a UI usa.
  const mirror = await chrome.storage.local.get(HABITS_MIRROR_KEY);
  const habits = (mirror[HABITS_MIRROR_KEY] ?? []) as HabitScheduleInfo[];
  const habit = habits.find((item) => item.id === state.habitId);

  if (habit && !shouldCompleteToday(habit)) return;

  const locale = await currentLocale();

  await showNotification(
    // mesmo id da notificação que a página emite (tag "habit-reminder"),
    // para o Chrome substituir em vez de empilhar duas iguais
    "ristretto:habit-reminder",
    translate("notif.habitReminder", undefined, locale),
    translate(
      "notif.habitReminderBody",
      { habit: habit?.name ?? state.habitName },
      locale
    ),
    true
  );
  await playSoundInBackground(
    "/sounds/notification.mp3",
    settings.notificationVolume
  );
}

// ------------------------------------------------------------- dock flutuante

const DOCK_SCRIPT_ID = "ristretto-overlay-dock";

/**
 * Por padrão o `storage.session` é invisível para content scripts. O dock
 * flutuante precisa dele para saber quais apps estão abertos e acender a
 * bolinha — e é só leitura de estado nosso, nada sensível.
 */
function liberarSessionParaOsScripts() {
  try {
    void chrome.storage.session.setAccessLevel({
      accessLevel: "TRUSTED_AND_UNTRUSTED_CONTEXTS",
    });
  } catch (error) {
    console.debug("[ristretto] setAccessLevel indisponível:", error);
  }
}

liberarSessionParaOsScripts();

/**
 * O dock vive dentro das páginas do usuário, então é um content script — e o
 * registro é dinâmico de propósito: nada é injetado enquanto a pessoa não
 * ligar a opção e conceder acesso aos sites. Desligar remove o registro.
 */
async function syncDockRegistration() {
  const stored = await chrome.storage.local.get(DOCK_STORAGE_KEY);
  const settings: DockSettings = {
    ...defaultDockSettings(),
    ...(stored[DOCK_STORAGE_KEY] ?? {}),
  };

  const registrados = await chrome.scripting.getRegisteredContentScripts({
    ids: [DOCK_SCRIPT_ID],
  });

  const temPermissao = await chrome.permissions.contains({
    origins: DOCK_ORIGINS,
  });

  if (!settings.enabled || !temPermissao) {
    if (registrados.length) {
      await chrome.scripting.unregisterContentScripts({ ids: [DOCK_SCRIPT_ID] });
    }
    return;
  }

  if (registrados.length) return;

  try {
    await chrome.scripting.registerContentScripts([
      {
        id: DOCK_SCRIPT_ID,
        js: ["overlay-dock.js"],
        matches: DOCK_ORIGINS,
        runAt: "document_idle",
        allFrames: false,
      },
    ]);
  } catch (error) {
    console.error("[ristretto] não foi possível registrar o dock:", error);
  }
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && DOCK_STORAGE_KEY in changes) {
    void syncDockRegistration();
  }
});

chrome.permissions.onAdded.addListener(() => void syncDockRegistration());
chrome.permissions.onRemoved.addListener(() => void syncDockRegistration());
chrome.runtime.onStartup.addListener(() => void syncDockRegistration());

// -------------------------------------------------------------- modo desenho

const DRAW_SCRIPT = "overlay-draw.js";

/**
 * Liga/desliga o Draw numa aba.
 *
 * Diferente do dock, este script nunca fica registrado: ele é injetado na
 * hora, e o próprio bundle sabe se desmontar quando já está na página. Com a
 * permissão `activeTab`, o atalho e o painel funcionam em qualquer site sem
 * pedir acesso permanente a nada.
 */
async function toggleDrawOnTab(tabId: number) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: [DRAW_SCRIPT],
    });

    return true;
  } catch (error) {
    // Páginas internas do Chrome, a Web Store e PDFs recusam injeção — e aí
    // não há o que fazer. Mas o mesmo erro aparece quando o bundle não está
    // em `dist/`, e esse vale gritar: o clique não faz nada e nada explica.
    console.warn("[ristretto] não deu para abrir o modo desenho:", error);
    return false;
  }
}

/** Só o id interessa aqui — por isso a permissão "tabs" segue dispensável. */
async function activeTabId(): Promise<number | null> {
  try {
    const [tab] = await chrome.tabs.query({
      active: true,
      lastFocusedWindow: true,
    });

    return tab?.id ?? null;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ janelas

type WindowMap = Record<string, number>;
type BoundsMap = Record<
  string,
  { left?: number; top?: number; width: number; height: number }
>;

async function getOpenWindows(): Promise<WindowMap> {
  const stored = await chrome.storage.session.get(OPEN_WINDOWS_KEY);
  return (stored[OPEN_WINDOWS_KEY] ?? {}) as WindowMap;
}

/**
 * Abre o app numa janela própria do navegador (sem barra de abas). Se já
 * existe uma janela daquele app, só traz para a frente — nada de duplicar.
 */
/**
 * Quem estava na frente antes do clique atual.
 *
 * Clicar no dock foca a janela da página, então perguntar "a janela do app
 * está focada?" responderia sempre que não. Guardando o foco anterior dá para
 * saber que o usuário veio *de lá* — e aí o clique minimiza, como numa barra
 * de tarefas.
 */
let focoAtual: number | undefined;
let focoAnterior: number | undefined;

chrome.windows.onFocusChanged.addListener((windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) return;
  if (windowId === focoAtual) return;

  focoAnterior = focoAtual;
  focoAtual = windowId;
});

async function openAppWindow(appId: string) {
  const openWindows = await getOpenWindows();
  const existingId = openWindows[appId];

  if (typeof existingId === "number") {
    try {
      const janela = await chrome.windows.get(existingId);

      if (janela.state === "minimized") {
        await chrome.windows.update(existingId, {
          state: "normal",
          focused: true,
        });
        return;
      }

      // estava à vista e em primeiro plano: o clique esconde, como no dock
      // de um sistema operacional
      if (existingId === focoAtual || existingId === focoAnterior) {
        await chrome.windows.update(existingId, { state: "minimized" });
        return;
      }

      await chrome.windows.update(existingId, {
        focused: true,
        drawAttention: true,
      });
      return;
    } catch {
      // a janela foi fechada sem o onRemoved chegar; segue e cria outra
      delete openWindows[appId];
    }
  }

  const storedBounds = await chrome.storage.local.get(WINDOW_BOUNDS_KEY);
  const bounds = ((storedBounds[WINDOW_BOUNDS_KEY] ?? {}) as BoundsMap)[appId];
  const size = APP_WINDOW_SIZES[appId] ?? DEFAULT_WINDOW_SIZE;

  const fitted = await fitToScreen({
    left: bounds?.left,
    top: bounds?.top,
    width: bounds?.width ?? size.width,
    height: bounds?.height ?? size.height,
  });

  const created = await chrome.windows.create({
    url: chrome.runtime.getURL(`app.html?app=${encodeURIComponent(appId)}`),
    type: "popup",
    focused: true,
    width: fitted.width,
    height: fitted.height,
    ...(fitted.left !== undefined ? { left: fitted.left } : {}),
    ...(fitted.top !== undefined ? { top: fitted.top } : {}),
  });

  if (created?.id !== undefined) {
    openWindows[appId] = created.id;
    await chrome.storage.session.set({ [OPEN_WINDOWS_KEY]: openWindows });
  }
}

/**
 * Abre (ou reaproveita) a janela do player do YouTube.
 *
 * O vídeo não pode ser embutido numa página de extensão — o YouTube bloqueia
 * embeds de origem chrome-extension:// com erro 153/152. Então o play acontece
 * no próprio YouTube, numa janela sem barra de abas que é reusada a cada vídeo.
 */
async function openYouTubeWindow(url: string) {
  let target: URL;

  try {
    target = new URL(url);
  } catch {
    return;
  }

  // a URL vem da página; só https entra aqui
  if (target.protocol !== "https:") return;

  const openWindows = await getOpenWindows();
  const existingWindowId = openWindows[YOUTUBE_WINDOW_ID];
  const storedTab = await chrome.storage.session.get(YOUTUBE_TAB_KEY);
  const existingTabId = storedTab[YOUTUBE_TAB_KEY] as number | undefined;

  if (typeof existingWindowId === "number" && typeof existingTabId === "number") {
    try {
      await chrome.tabs.update(existingTabId, { url: target.toString() });
      await chrome.windows.update(existingWindowId, {
        focused: true,
        drawAttention: true,
      });
      return;
    } catch {
      // a janela foi fechada sem o onRemoved chegar
      delete openWindows[YOUTUBE_WINDOW_ID];
    }
  }

  const storedBounds = await chrome.storage.local.get(WINDOW_BOUNDS_KEY);
  const bounds = ((storedBounds[WINDOW_BOUNDS_KEY] ?? {}) as BoundsMap)[
    YOUTUBE_WINDOW_ID
  ];

  const fitted = await fitToScreen({
    left: bounds?.left,
    top: bounds?.top,
    width: bounds?.width ?? 720,
    height: bounds?.height ?? 480,
  });

  const created = await chrome.windows.create({
    url: target.toString(),
    type: "popup",
    focused: true,
    width: fitted.width,
    height: fitted.height,
    ...(fitted.left !== undefined ? { left: fitted.left } : {}),
    ...(fitted.top !== undefined ? { top: fitted.top } : {}),
  });

  if (created?.id !== undefined) {
    const createdTabId = created.tabs?.[0]?.id;

    openWindows[YOUTUBE_WINDOW_ID] = created.id;
    await chrome.storage.session.set({
      [OPEN_WINDOWS_KEY]: openWindows,
      [YOUTUBE_TAB_KEY]: createdTabId,
    });
  }
}

/**
 * Põe o botão de "fixar" dentro da janela do player.
 *
 * É o jeito mais confiável de acionar o PiP: o clique acontece na própria
 * página do vídeo, então a ativação do usuário é indiscutível — é também o
 * cenário em que a extensão de PiP do Google age (a aba ativa).
 */
async function injectPinButton(tabId: number) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ["float-player-ui.js"],
    });
  } catch (error) {
    console.debug("[ristretto] não foi possível injetar o botão:", error);
  }
}

/** Quando o usuário libera o acesso ao site, o botão entra na hora. */
chrome.permissions.onAdded.addListener((permissions) => {
  if (!permissions.origins?.some((origin) => origin.includes("youtube.com"))) {
    return;
  }

  void (async () => {
    const stored = await chrome.storage.session.get(YOUTUBE_TAB_KEY);
    const tabId = stored[YOUTUBE_TAB_KEY];
    if (typeof tabId === "number") await injectPinButton(tabId);
  })();
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status !== "complete") return;

  void (async () => {
    const stored = await chrome.storage.session.get(YOUTUBE_TAB_KEY);
    if (stored[YOUTUBE_TAB_KEY] !== tabId) return;
    await injectPinButton(tabId);
  })();
});

async function forgetWindow(windowId: number) {
  const openWindows = await getOpenWindows();
  const appId = Object.keys(openWindows).find(
    (key) => openWindows[key] === windowId
  );

  if (!appId) return;

  delete openWindows[appId];
  await chrome.storage.session.set({ [OPEN_WINDOWS_KEY]: openWindows });

  if (appId === YOUTUBE_WINDOW_ID) {
    await chrome.storage.session.remove(YOUTUBE_TAB_KEY);
  }
}

/** Guarda posição e tamanho para a janela reabrir onde o usuário deixou. */
async function rememberBounds(window: chrome.windows.Window) {
  if (window.id === undefined) return;

  const openWindows = await getOpenWindows();
  const appId = Object.keys(openWindows).find(
    (key) => openWindows[key] === window.id
  );

  if (!appId || !window.width || !window.height) return;

  // maximizar não é "o tamanho que o usuário escolheu": gravar isso faria
  // todas as aberturas seguintes nascerem ocupando a tela inteira. O payload
  // do onBoundsChanged não traz o state, então vale consultar a janela.
  let state = window.state;

  try {
    state = (await chrome.windows.get(window.id)).state;
  } catch {
    return; // janela fechada no meio do caminho
  }

  if (state && state !== "normal") return;

  const stored = await chrome.storage.local.get(WINDOW_BOUNDS_KEY);
  const bounds = (stored[WINDOW_BOUNDS_KEY] ?? {}) as BoundsMap;

  bounds[appId] = {
    left: window.left,
    top: window.top,
    width: window.width,
    height: window.height,
  };

  await chrome.storage.local.set({ [WINDOW_BOUNDS_KEY]: bounds });
}

// ------------------------------------------------------------------ eventos

chrome.windows.onRemoved.addListener((windowId) => {
  void forgetWindow(windowId);
});

chrome.windows.onBoundsChanged?.addListener((window) => {
  void rememberBounds(window);
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === POMODORO_ALARM) {
    void handlePomodoroEnd();
    return;
  }

  if (alarm.name.startsWith(HABIT_ALARM_PREFIX)) {
    void handleHabitReminder(alarm.name);
  }
});

/**
 * Atalho de teclado, no mesmo modelo da extensão de PiP do Google: injeta na
 * **aba ativa**, que é onde o usuário está olhando. É o caminho mais confiável
 * porque a ativação do usuário vem do próprio comando e o alvo nunca está em
 * segundo plano.
 */
chrome.commands.onCommand.addListener((command, tab) => {
  if (command === "toggle-draw") {
    // o comando concede `activeTab` para esta aba, então a injeção vale
    // mesmo sem acesso permanente ao site
    void (async () => {
      const tabId = tab?.id ?? (await activeTabId());
      if (tabId) await toggleDrawOnTab(tabId);
    })();

    return;
  }

  if (command !== "float-player" || !tab?.id) return;

  void chrome.scripting
    .executeScript({
      target: { tabId: tab.id, allFrames: true },
      func: floatPlayerInPage,
    })
    .catch((error) => {
      // sem permissão para a aba (não é YouTube) ou aba sem vídeo
      console.debug("[ristretto] atalho de flutuar ignorado:", error);
    });
});

chrome.notifications.onClicked.addListener((notificationId) => {
  chrome.notifications.clear(notificationId);
  void openAppWindow(
    notificationId.startsWith("ristretto:habit") ? "habit" : "pomodoro"
  );
});

async function openRistretto(appId?: string) {
  const url = chrome.runtime.getURL("newtab.html");

  // getContexts enxerga as abas da propria extensao sem exigir a permissao
  // "tabs" (que na instalacao aparece como "ler seu historico de navegacao")
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ["TAB" as chrome.runtime.ContextType],
  });

  const target = contexts.find(
    (context) => context.documentUrl?.startsWith(url) && context.tabId >= 0
  );

  if (target) {
    await chrome.tabs.update(target.tabId, { active: true });

    if (target.windowId >= 0) {
      await chrome.windows.update(target.windowId, { focused: true });
    }

    if (appId) {
      try {
        await chrome.tabs.sendMessage(target.tabId, {
          type: "ristretto:open-app",
          appId,
        });
      } catch {
        // a aba pode ter sido descartada entre a consulta e o envio
      }
    }

    return;
  }

  // `?workspace=1` ignora o modo escolhido para a nova aba: sem ele, esta
  // abertura intencional cairia no desvio.
  await chrome.tabs.create({ url: `${url}?workspace=1` });
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // mensagens destinadas ao offscreen document passam direto
  if (message?.target === "offscreen") return false;

  switch (message?.type) {
    case "pomodoro:start": {
      const state: PomodoroAlarmState = {
        phase: message.phase ?? "work",
        nextDuration: message.nextDuration ?? 5,
        endsAt: message.endsAt,
      };

      void (async () => {
        await chrome.storage.session.set({ pomodoro: state });
        await chrome.storage.session.remove("pomodoroHandledAt");
        await chrome.alarms.clear(POMODORO_ALARM);
        chrome.alarms.create(POMODORO_ALARM, { when: state.endsAt });
        sendResponse({ ok: true });
      })();

      return true;
    }

    case "pomodoro:stop": {
      void (async () => {
        await chrome.alarms.clear(POMODORO_ALARM);
        await chrome.storage.session.remove(["pomodoro", "pomodoroHandledAt"]);
        sendResponse({ ok: true });
      })();

      return true;
    }

    /**
     * A pagina pergunta: "o tempo acabou, você já tratou isso?".
     * Se o service worker ja notificou, a pagina so atualiza a UI.
     */
    case "pomodoro:claim-end": {
      void (async () => {
        const stored = await chrome.storage.session.get("pomodoroHandledAt");
        const handledAt = stored.pomodoroHandledAt as number | undefined;
        const handled = typeof handledAt === "number" && Date.now() - handledAt < 120_000;

        await chrome.alarms.clear(POMODORO_ALARM);
        await chrome.storage.session.remove(["pomodoro", "pomodoroHandledAt"]);
        sendResponse({ handledByBackground: handled });
      })();

      return true;
    }

    case "habit:schedule": {
      void (async () => {
        const alarmName = `${HABIT_ALARM_PREFIX}${message.habitId}`;
        await chrome.storage.session.set({
          [`habit:${alarmName}`]: {
            habitId: message.habitId,
            habitName: message.habitName,
          } satisfies HabitAlarmState,
        });
        await chrome.alarms.clear(alarmName);
        chrome.alarms.create(alarmName, {
          when: message.when,
          periodInMinutes: message.daily ? 60 * 24 : undefined,
        });
        sendResponse({ ok: true });
      })();

      return true;
    }

    case "habit:cancel": {
      void (async () => {
        const alarmName = `${HABIT_ALARM_PREFIX}${message.habitId}`;
        await chrome.alarms.clear(alarmName);
        await chrome.storage.session.remove(`habit:${alarmName}`);
        sendResponse({ ok: true });
      })();

      return true;
    }

    /** Veio do dock flutuante: a aba é a de quem mandou. */
    case "draw:toggle": {
      void (async () => {
        const tabId = sender.tab?.id ?? (await activeTabId());
        sendResponse({ ok: tabId ? await toggleDrawOnTab(tabId) : false });
      })();

      return true;
    }

    /** Veio do painel do ícone, que não roda dentro de aba nenhuma. */
    case "draw:toggle-active": {
      void (async () => {
        const tabId = await activeTabId();
        sendResponse({ ok: tabId ? await toggleDrawOnTab(tabId) : false });
      })();

      return true;
    }

    /**
     * Captura da área visível, para o PNG sair com a página junto. Só o
     * service worker pode chamar isso; o content script não tem a API.
     */
    case "draw:capture": {
      void (async () => {
        try {
          const dataUrl = await chrome.tabs.captureVisibleTab(
            sender.tab?.windowId ?? chrome.windows.WINDOW_ID_CURRENT,
            { format: "png" }
          );

          sendResponse({ dataUrl });
        } catch (error) {
          console.debug("[ristretto] captura recusada:", error);
          sendResponse({ dataUrl: null });
        }
      })();

      return true;
    }

    case "open-window": {
      void (async () => {
        await openAppWindow(message.appId);
        sendResponse({ ok: true });
      })();

      return true;
    }

    /**
     * Fecha a janela de um app — é o "Fechar" do menu de contexto do dock.
     * Limpar o índice fica por conta do `windows.onRemoved`, que também pega
     * o fechamento feito pelo próprio botão da janela.
     */
    case "close-window": {
      void (async () => {
        const openWindows = await getOpenWindows();
        const windowId = openWindows[message.appId];

        if (typeof windowId === "number") {
          try {
            await chrome.windows.remove(windowId);
          } catch {
            // janela já tinha sido fechada por fora
          }
        }

        sendResponse({ ok: true });
      })();

      return true;
    }

    case "youtube:open": {
      void (async () => {
        await openYouTubeWindow(message.url);
        sendResponse({ ok: true });
      })();

      return true;
    }

    case "i18n:strings": {
      void (async () => {
        const locale = await currentLocale();
        const keys = (message.keys ?? []) as TranslationKey[];

        sendResponse(
          Object.fromEntries(
            keys.map((key) => [key, translate(key, undefined, locale)])
          )
        );
      })();

      return true;
    }

    case "screen-info": {
      void (async () => {
        if (
          typeof message.width === "number" &&
          typeof message.height === "number"
        ) {
          await chrome.storage.session.set({
            [SCREEN_KEY]: { width: message.width, height: message.height },
          });
        }

        sendResponse({ ok: true });
      })();

      return true;
    }

    case "youtube:inject-pin": {
      void (async () => {
        const stored = await chrome.storage.session.get(YOUTUBE_TAB_KEY);
        const tabId = stored[YOUTUBE_TAB_KEY];
        if (typeof tabId === "number") await injectPinButton(tabId);
        sendResponse({ ok: true });
      })();

      return true;
    }

    case "youtube:minimize": {
      void (async () => {
        const openWindows = await getOpenWindows();
        const windowId = openWindows[YOUTUBE_WINDOW_ID];

        if (typeof windowId === "number") {
          // com o vídeo flutuando em PiP, a janela grande só atrapalha
          try {
            await chrome.windows.update(windowId, { state: "minimized" });
          } catch {
            // janela já fechada
          }
        }

        sendResponse({ ok: true });
      })();

      return true;
    }

    case "youtube:focus": {
      void (async () => {
        const openWindows = await getOpenWindows();
        const windowId = openWindows[YOUTUBE_WINDOW_ID];

        if (typeof windowId === "number") {
          try {
            await chrome.windows.update(windowId, {
              state: "normal",
              focused: true,
            });
          } catch {
            // janela já fechada
          }
        }

        sendResponse({ ok: true });
      })();

      return true;
    }

    case "window:rekey": {
      const windowId = sender.tab?.windowId;

      void (async () => {
        if (typeof windowId === "number") {
          const openWindows = await getOpenWindows();

          if (openWindows[message.from] === windowId) {
            delete openWindows[message.from];
          }

          openWindows[message.to] = windowId;
          await chrome.storage.session.set({ [OPEN_WINDOWS_KEY]: openWindows });
        }

        sendResponse({ ok: true });
      })();

      return true;
    }

    case "window:minimize":
    case "window:restore": {
      const windowId = sender.tab?.windowId;

      void (async () => {
        if (typeof windowId === "number") {
          try {
            await chrome.windows.update(
              windowId,
              message.type === "window:minimize"
                ? { state: "minimized" }
                : { state: "normal", focused: true }
            );
          } catch {
            // janela já fechada
          }
        }

        sendResponse({ ok: true });
      })();

      return true;
    }

    case "open-workspace": {
      void (async () => {
        await openRistretto(message.appId);
        sendResponse({ ok: true });
      })();

      return true;
    }

    case "notify": {
      void (async () => {
        await showNotification(
          message.id ?? `ristretto:${Date.now()}`,
          message.title,
          message.body,
          message.requireInteraction ?? false
        );
        sendResponse({ ok: true });
      })();

      return true;
    }

    default:
      return false;
  }
});

chrome.runtime.onInstalled.addListener((details) => {
  void syncDockRegistration();

  if (details.reason === "install") {
    void chrome.tabs.create({
      url: chrome.runtime.getURL("newtab.html?workspace=1"),
    });
  }
});
