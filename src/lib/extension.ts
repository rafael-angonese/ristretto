/**
 * Ponte entre a UI (nova aba) e o service worker.
 *
 * Tudo aqui degrada em silêncio quando o código roda fora de uma extensão
 * (`pnpm dev` no navegador comum), para o app continuar utilizável em dev.
 */

import { floatPlayerInPage } from "@/lib/float-player";
import { CHROME_SHORTCUTS_URL } from "@/lib/shortcuts";

export const isExtension =
  typeof chrome !== "undefined" && typeof chrome.runtime?.id === "string";

export type PomodoroPhase = "work" | "break" | "longBreak";

async function send<T = unknown>(message: Record<string, unknown>): Promise<T | null> {
  if (!isExtension) return null;

  try {
    return (await chrome.runtime.sendMessage(message)) as T;
  } catch (error) {
    console.error("[ristretto] falha ao falar com o service worker:", error);
    return null;
  }
}

/** Agenda o fim da fase atual do pomodoro no service worker. */
export function schedulePomodoroAlarm(
  endsAt: number,
  phase: PomodoroPhase,
  nextDuration: number
) {
  return send({ type: "pomodoro:start", endsAt, phase, nextDuration });
}

export function cancelPomodoroAlarm() {
  return send({ type: "pomodoro:stop" });
}

/**
 * Pergunta ao service worker se o fim da fase já foi tratado por ele
 * (notificação + alarme). Retorna `true` quando a página ainda precisa
 * notificar por conta própria.
 */
export async function claimPomodoroEnd(): Promise<boolean> {
  if (!isExtension) return true;

  const result = await send<{ handledByBackground?: boolean }>({
    type: "pomodoro:claim-end",
  });

  return !result?.handledByBackground;
}

export function scheduleHabitReminder(
  habitId: string,
  habitName: string,
  when: number,
  daily = true
) {
  return send({ type: "habit:schedule", habitId, habitName, when, daily });
}

export function cancelHabitReminder(habitId: string) {
  return send({ type: "habit:cancel", habitId });
}

/** Abre (ou reaproveita) a janela do player do YouTube. */
export function openYouTubeWindow(url: string) {
  return send({ type: "youtube:open", url });
}

const YOUTUBE_TAB_SESSION_KEY = "youtubeTab";

/**
 * O acesso ao YouTube é pedido no uso, não na instalação: o host mora em
 * `optional_host_permissions`, então ninguém vê "ler e alterar seus dados em
 * youtube.com" na caixa de permissões ao instalar. Sem o acesso, qualquer
 * executeScript na aba do YouTube falha calado e o botão de fixar nunca
 * aparece — por isso a UI pergunta antes de tentar.
 *
 * O curinga cobre `music.` e `m.` além do `www.`: o player abre os três.
 */
export const YOUTUBE_ORIGIN = "https://*.youtube.com/*";

/**
 * A conferência usa o host que o player realmente abre, e não o curinga.
 *
 * Checar o padrão estreito acerta nos dois caminhos: quem concedeu o curinga
 * acima o cobre, e quem liberou à mão em "Acesso ao site" normalmente tem só
 * o `www` — com o curinga na pergunta, esse segundo caso responderia "não"
 * para sempre.
 */
const YOUTUBE_WATCH_ORIGIN = "https://www.youtube.com/*";

export async function hasYouTubeAccess(): Promise<boolean> {
  if (!isExtension) return false;

  try {
    return await chrome.permissions.contains({
      origins: [YOUTUBE_WATCH_ORIGIN],
    });
  } catch {
    return false;
  }
}

/**
 * Garante acesso ao site de um link qualquer, para poder injetar a barra com
 * o botão de fixar. Precisa sair de um clique: o Chrome exige ativação do
 * usuário para pedir permissão.
 */
export async function ensureSiteAccess(url: string): Promise<boolean> {
  if (!isExtension) return false;

  let origin: string;

  try {
    origin = `${new URL(url).origin}/*`;
  } catch {
    return false;
  }

  try {
    if (await chrome.permissions.contains({ origins: [origin] })) return true;
    return await chrome.permissions.request({ origins: [origin] });
  } catch (error) {
    console.error("[ristretto] falha ao pedir acesso ao site:", error);
    return false;
  }
}

/** Precisa sair de um clique: o Chrome exige ativação do usuário. */
export async function requestYouTubeAccess(): Promise<boolean> {
  if (!isExtension) return false;

  try {
    const granted = await chrome.permissions.request({
      origins: [YOUTUBE_ORIGIN],
    });

    if (granted) await send({ type: "youtube:inject-pin" });
    return granted;
  } catch (error) {
    console.error("[ristretto] falha ao pedir acesso ao YouTube:", error);
    return false;
  }
}

export async function getYouTubePlayerTab(): Promise<number | null> {
  if (!isExtension) return null;

  try {
    const stored = await chrome.storage.session.get(YOUTUBE_TAB_SESSION_KEY);
    const tabId = stored[YOUTUBE_TAB_SESSION_KEY];
    return typeof tabId === "number" ? tabId : null;
  } catch {
    return null;
  }
}

export type PopOutResult =
  | "ok"
  | "no-window"
  | "no-permission"
  | "not-ready"
  | "failed";

type InjectionResult = Awaited<ReturnType<typeof floatPlayerInPage>>;

/** Último erro reportado pela injeção, para a UI poder mostrar o motivo. */
export let lastPopOutError: string | null = null;

/**
 * Faz o player do YouTube flutuar acima de tudo.
 *
 * Dois cuidados que vieram da extensão de PiP do Google:
 *
 * 1. A janela do player é **focada antes** da injeção. O Chrome concede a
 *    ativação do usuário ao script injetado, e na extensão do Google o alvo é
 *    sempre a aba ativa — injetar numa janela em segundo plano é o caminho
 *    que falha.
 * 2. O vídeo escolhido é o maior com mídia carregada, não o primeiro da
 *    página.
 *
 * E, como lá, a chamada precisa sair do handler do clique: a ativação do
 * usuário não sobrevive a um hop pelo service worker.
 */
export async function popOutPlayer(): Promise<PopOutResult> {
  lastPopOutError = null;

  if (!isExtension) return "no-window";

  const tabId = await getYouTubePlayerTab();
  if (tabId === null) return "no-window";

  // sem acesso ao site não há injeção possível
  if (!(await hasYouTubeAccess())) return "no-permission";

  // traz a janela do player para a frente antes de injetar
  await send({ type: "youtube:focus" });

  // a ativação do usuário dura ~5s — esse é o teto real da espera abaixo
  for (let attempt = 0; attempt < 11; attempt++) {
    let results: chrome.scripting.InjectionResult<InjectionResult>[];

    try {
      results = (await chrome.scripting.executeScript({
        target: { tabId, allFrames: true },
        func: floatPlayerInPage,
      })) as chrome.scripting.InjectionResult<InjectionResult>[];
    } catch (error) {
      lastPopOutError = (error as Error).message;
      return "no-window";
    }

    const success = results.find((entry) => entry.result?.ok);
    if (success) {
      // com o player flutuando, a janela grande só atrapalha
      if (!success.result?.toggled) void send({ type: "youtube:minimize" });
      return "ok";
    }

    const ready = results.find((entry) => entry.result?.ready);
    if (ready) {
      lastPopOutError = ready.result?.error ?? null;
      return "failed";
    }

    await new Promise((resolve) => setTimeout(resolve, 400));
  }

  // o vídeo nunca ficou pronto dentro da janela de ativação
  return "not-ready";
}

/**
 * Informa ao service worker a área útil da tela. Ele não tem acesso a
 * `screen`, e sem isso não dá para impedir que uma janela nasça maior que o
 * monitor.
 */
export function reportScreenSize() {
  if (!isExtension || typeof screen === "undefined") return;

  void send({
    type: "screen-info",
    width: screen.availWidth,
    height: screen.availHeight,
  });
}

/** Esquece posição/tamanho guardados de todas as janelas. */
export async function resetWindowBounds() {
  if (!isExtension) return;

  try {
    await chrome.storage.local.remove("windowBounds");
  } catch (error) {
    console.error("[ristretto] falha ao limpar tamanhos:", error);
  }
}

/** Minimiza a janela de onde a chamada partiu (usado ao fixar o app). */
export function minimizeOwnWindow() {
  return send({ type: "window:minimize" });
}

/**
 * Avisa que esta janela passou a mostrar outro app, para o service worker
 * continuar sabendo o que está aberto onde.
 */
export function rekeyOwnWindow(from: string, to: string) {
  return send({ type: "window:rekey", from, to });
}

/** Restaura a janela de origem quando o app deixa de flutuar. */
export function restoreOwnWindow() {
  return send({ type: "window:restore" });
}

/** Traz a janela do player de volta (ela é minimizada ao flutuar). */
export function focusPlayerWindow() {
  return send({ type: "youtube:focus" });
}

/** Notificação nativa do Chrome (não precisa de permissão em runtime). */
export function notifyViaBackground(options: {
  id?: string;
  title: string;
  body: string;
  requireInteraction?: boolean;
}) {
  return send({ type: "notify", ...options });
}

/**
 * O service worker não enxerga o localStorage da página; espelha aqui o que
 * ele precisa saber (se pode notificar e com qual volume).
 */
export function syncSettingsToBackground(settings: {
  notificationsEnabled: boolean;
  pomodoroNotifications: boolean;
  habitReminders: boolean;
  notificationVolume: number;
}) {
  if (!isExtension) return;

  try {
    void chrome.storage.local.set({ settings });
  } catch (error) {
    console.error("[ristretto] falha ao espelhar settings:", error);
  }
}

/**
 * Abre a página de atalhos do Chrome. `window.open` e `<a href>` não servem:
 * nenhuma página — nem a da própria extensão — pode navegar para `chrome://`.
 * Só a API de abas chega lá, e ela não exige a permissão "tabs".
 */
export async function openShortcutsPage(): Promise<boolean> {
  if (!isExtension) return false;

  try {
    await chrome.tabs.create({ url: CHROME_SHORTCUTS_URL });
    return true;
  } catch (error) {
    console.error("[ristretto] falha ao abrir a página de atalhos:", error);
    return false;
  }
}

/**
 * Teclas que o navegador tem hoje para cada comando, na forma que o Chrome
 * mostra ("Alt+Shift+C", "⌥⇧C" no mac). Vem vazia quando o comando ficou sem
 * atalho — o Chrome só dá quatro de presente na instalação, e a pessoa pode
 * ter apagado o resto.
 */
export async function readBrowserShortcuts(): Promise<Record<string, string>> {
  if (!isExtension || !chrome.commands?.getAll) return {};

  try {
    const commands = await chrome.commands.getAll();

    return Object.fromEntries(
      commands.map((command) => [command.name ?? "", command.shortcut ?? ""])
    );
  } catch (error) {
    console.error("[ristretto] falha ao ler os atalhos:", error);
    return {};
  }
}
