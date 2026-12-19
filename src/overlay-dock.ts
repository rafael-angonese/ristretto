/**
 * Dock flutuante do Ristretto, injetado nas páginas que você visita.
 *
 * Três decisões que moldam este arquivo:
 *
 * 1. **Shadow DOM.** O dock vive na página dos outros, com CSS que não
 *    controlamos. Um shadow root isola os estilos nos dois sentidos: a página
 *    não vaza para dentro, e o nosso não vaza para fora.
 * 2. **Script clássico, sem React.** Entra por `chrome.scripting`, então os
 *    ícones vêm como SVG (`lib/app-icons`) e a UI é DOM na mão.
 * 3. **Nada de permissão permanente.** O registro do content script é dinâmico
 *    (`registerContentScripts`), feito pelo service worker só quando o usuário
 *    liga o dock e concede acesso aos sites.
 */
import { APP_ICON_PATHS } from "@/lib/app-icons";
import { fetchStrings, type RemoteStrings } from "@/lib/i18n/remote";
import {
  DOCK_STORAGE_KEY,
  defaultDockSettings,
  type DockPosition,
  type DockSettings,
} from "@/lib/dock-settings";
import {
  DEFAULT_DOCK_APPS,
  DOCK_APPS_STORAGE_KEY,
  normalizeDockAppsSettings,
  visibleDockApps,
} from "@/lib/dock-apps";
import {
  getDrawOverlay,
  onDrawOverlayChange,
  type DrawOverlayPhase,
} from "@/lib/draw/overlay-state";

const HOST_ID = "ristretto-overlay-dock";

function estilos(settings: DockSettings) {
  const { position, collapsed, offset } = settings;
  const eixo = position === "bottom" || position === "top" ? "row" : "column";

  const ancora = offset
    ? `left: ${offset.x}px; top: ${offset.y}px; transform: none;`
    : {
        bottom: "bottom: 16px; left: 50%; transform: translateX(-50%);",
        top: "top: 16px; left: 50%; transform: translateX(-50%);",
        left: "left: 12px; top: 50%; transform: translateY(-50%);",
        right: "right: 12px; top: 50%; transform: translateY(-50%);",
      }[position];

  return `
    :host { all: initial; }

    .dock {
      position: fixed;
      ${ancora}
      z-index: 2147483647;
      display: flex;
      flex-direction: ${eixo};
      align-items: center;
      gap: 4px;
      padding: 6px;
      border-radius: 14px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(16, 16, 18, 0.82);
      backdrop-filter: blur(12px);
      box-shadow: 0 8px 28px rgba(0, 0, 0, 0.35);
      font: 500 11px/1 system-ui, -apple-system, sans-serif;
      opacity: ${collapsed ? "0.35" : "0.55"};
      transition: opacity 0.18s ease;
    }

    .dock:hover,
    /* com o menu aberto o ponteiro sai do dock: deixá-lo apagar seria estranho */
    .dock.com-menu { opacity: 1; }

    button {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 34px;
      height: 34px;
      padding: 0;
      border: 0;
      border-radius: 10px;
      background: transparent;
      color: rgba(255, 255, 255, 0.72);
      cursor: pointer;
      transition: background 0.15s ease, color 0.15s ease, transform 0.15s ease;
    }

    button:hover {
      background: rgba(255, 255, 255, 0.12);
      color: #fff;
      transform: ${eixo === "row" ? "translateY(-2px)" : "translateX(2px)"};
    }

    .item {
      position: relative;
      display: flex;
    }

    .dot {
      position: absolute;
      ${
        eixo === "row"
          ? "bottom: 2px; left: 50%; transform: translateX(-50%);"
          : "right: 2px; top: 50%; transform: translateY(-50%);"
      }
      width: 4px;
      height: 4px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.85);
      pointer-events: none;
    }

    /* minimizado: existe, mas não está à vista */
    .dot.dim { opacity: 0.4; }

    .grip {
      width: ${eixo === "row" ? "16px" : "34px"};
      height: ${eixo === "row" ? "34px" : "16px"};
      color: rgba(255, 255, 255, 0.35);
      cursor: grab;
      touch-action: none;
    }

    .grip:active { cursor: grabbing; }
    .grip:hover { background: transparent; transform: none; color: rgba(255,255,255,.7); }

    .handle {
      width: ${eixo === "row" ? "18px" : "34px"};
      height: ${eixo === "row" ? "34px" : "18px"};
      color: rgba(255, 255, 255, 0.45);
    }

    .separator {
      background: rgba(255, 255, 255, 0.12);
      ${eixo === "row" ? "width: 1px; height: 20px;" : "height: 1px; width: 20px;"}
    }

    /* menu do botão direito — posicionado em JS, junto do ícone clicado */
    .menu {
      position: fixed;
      z-index: 2147483647;
      display: flex;
      flex-direction: column;
      gap: 2px;
      min-width: 136px;
      padding: 4px;
      border-radius: 10px;
      border: 1px solid rgba(255, 255, 255, 0.12);
      background: rgba(16, 16, 18, 0.95);
      backdrop-filter: blur(12px);
      box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45);
      font: 500 11px/1 system-ui, -apple-system, sans-serif;
    }

    .menu-item {
      width: 100%;
      height: auto;
      justify-content: flex-start;
      padding: 7px 9px;
      border-radius: 7px;
      color: rgba(255, 255, 255, 0.85);
      font: inherit;
      text-align: left;
      white-space: nowrap;
    }

    .menu-item:hover {
      background: rgba(255, 255, 255, 0.12);
      color: #fff;
      transform: none;
    }

    .menu-item.perigo:hover {
      background: rgba(224, 49, 49, 0.22);
      color: #ff8787;
    }
  `;
}

const icone = (paths: string, tamanho = 17) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${tamanho}" height="${tamanho}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

const GRIP_VERTICAL = `<circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/>`;
const GRIP_HORIZONTAL = `<circle cx="12" cy="9" r="1"/><circle cx="19" cy="9" r="1"/><circle cx="5" cy="9" r="1"/><circle cx="12" cy="15" r="1"/><circle cx="19" cy="15" r="1"/><circle cx="5" cy="15" r="1"/>`;

/**
 * Arrasta o dock pela alça e grava onde ele parou.
 *
 * Durante o gesto a posição é aplicada direto no estilo — gravar a cada
 * movimento faria o storage disparar o remonte do dock no meio do arrasto.
 */
function arrastavel(alca: HTMLElement, dock: HTMLElement, settings: DockSettings) {
  let inicio: { x: number; y: number } | null = null;
  let caixa: DOMRect | null = null;

  alca.addEventListener("pointerdown", (evento) => {
    evento.preventDefault();
    caixa = dock.getBoundingClientRect();
    inicio = { x: evento.clientX, y: evento.clientY };
    alca.setPointerCapture(evento.pointerId);
  });

  alca.addEventListener("pointermove", (evento) => {
    if (!inicio || !caixa) return;

    const x = caixa.left + (evento.clientX - inicio.x);
    const y = caixa.top + (evento.clientY - inicio.y);

    // mantém o dock dentro da janela, senão ele some numa borda
    const limiteX = Math.max(0, Math.min(x, window.innerWidth - caixa.width));
    const limiteY = Math.max(0, Math.min(y, window.innerHeight - caixa.height));

    dock.style.left = `${limiteX}px`;
    dock.style.top = `${limiteY}px`;
    dock.style.right = "auto";
    dock.style.bottom = "auto";
    dock.style.transform = "none";
  });

  const soltar = (evento: PointerEvent) => {
    if (!inicio) return;
    inicio = null;
    alca.releasePointerCapture(evento.pointerId);

    const final = dock.getBoundingClientRect();
    void chrome.storage.local.set({
      [DOCK_STORAGE_KEY]: {
        ...settings,
        offset: { x: Math.round(final.left), y: Math.round(final.top) },
      },
    });
  };

  alca.addEventListener("pointerup", soltar);
  alca.addEventListener("pointercancel", soltar);

  // duplo clique devolve o dock para a âncora escolhida nos ajustes
  alca.addEventListener("dblclick", () => {
    void chrome.storage.local.set({
      [DOCK_STORAGE_KEY]: { ...settings, offset: null },
    });
  });
}

interface ItemDeMenu {
  rotulo: string;
  /** Ação destrutiva: fica vermelha no hover, como numa dock de desktop. */
  perigo?: boolean;
  acao: () => void;
}

/**
 * Menu do botão direito, igual ao de uma dock de desktop.
 *
 * Mora no shadow root (o CSS da página não o alcança) e é posicionado à mão:
 * o dock é arrastável, então não dá para fixar um lado — o menu vai para o
 * lado em que sobra tela, medindo o próprio tamanho depois de entrar na
 * árvore.
 */
function abrirMenu(
  shadow: ShadowRoot,
  ancora: HTMLElement,
  horizontal: boolean,
  itens: ItemDeMenu[]
) {
  shadow.querySelector(".menu")?.remove();
  if (!itens.length) return;

  const dock = shadow.querySelector(".dock");
  const menu = document.createElement("div");
  menu.className = "menu";
  menu.setAttribute("role", "menu");

  const fechar = () => {
    menu.remove();
    dock?.classList.remove("com-menu");
    document.removeEventListener("pointerdown", aoClicarFora, true);
    document.removeEventListener("keydown", aoTeclar, true);
    window.removeEventListener("scroll", fechar, true);
    window.removeEventListener("resize", fechar);
  };

  function aoClicarFora(evento: Event) {
    if (evento.composedPath().includes(menu)) return;
    fechar();
  }

  function aoTeclar(evento: KeyboardEvent) {
    if (evento.key !== "Escape") return;
    evento.stopPropagation();
    fechar();
  }

  for (const item of itens) {
    const botao = document.createElement("button");
    botao.className = item.perigo ? "menu-item perigo" : "menu-item";
    botao.setAttribute("role", "menuitem");
    botao.textContent = item.rotulo;
    botao.addEventListener("click", () => {
      fechar();
      item.acao();
    });
    menu.appendChild(botao);
  }

  shadow.appendChild(menu);
  dock?.classList.add("com-menu");

  const alvo = ancora.getBoundingClientRect();
  const caixa = menu.getBoundingClientRect();
  const folga = 8;

  let left: number;
  let top: number;

  if (horizontal) {
    // dock deitado: o menu sobe, e desce se não houver espaço acima
    left = alvo.left + alvo.width / 2 - caixa.width / 2;
    top = alvo.top - caixa.height - folga;
    if (top < folga) top = alvo.bottom + folga;
  } else {
    // dock em pé: o menu sai pelo lado com mais tela
    top = alvo.top + alvo.height / 2 - caixa.height / 2;
    left = alvo.right + folga;
    if (left + caixa.width > window.innerWidth - folga) {
      left = alvo.left - caixa.width - folga;
    }
  }

  menu.style.left = `${Math.max(folga, Math.min(left, window.innerWidth - caixa.width - folga))}px`;
  menu.style.top = `${Math.max(folga, Math.min(top, window.innerHeight - caixa.height - folga))}px`;

  document.addEventListener("pointerdown", aoClicarFora, true);
  document.addEventListener("keydown", aoTeclar, true);
  window.addEventListener("scroll", fechar, true);
  window.addEventListener("resize", fechar);
}

const SETA = {
  bottom: `<path d="m18 15-6-6-6 6"/>`,
  top: `<path d="m6 9 6 6 6-6"/>`,
  left: `<path d="m9 18 6-6-6-6"/>`,
  right: `<path d="m15 18-6-6 6-6"/>`,
};

function montar(
  settings: DockSettings,
  apps: string[],
  strings: RemoteStrings,
  abertos: string[],
  desenho: DrawOverlayPhase | null
) {
  document.getElementById(HOST_ID)?.remove();
  if (!settings.enabled) return;

  const host = document.createElement("div");
  host.id = HOST_ID;
  const shadow = host.attachShadow({ mode: "open" });

  const style = document.createElement("style");
  style.textContent = estilos(settings);

  const dock = document.createElement("div");
  dock.className = "dock";

  const t = (key: string) => strings[key] ?? "";
  const horizontal = settings.position === "bottom" || settings.position === "top";

  /**
   * Esconde/mostra o desenho. Com o overlay já montado dá para falar direto
   * com ele — os dois content scripts dividem o mesmo mundo isolado —, o que
   * evita reinjetar os ~93 kB do bundle só para piscar a camada.
   */
  const alternarDesenho = () => {
    const overlay = getDrawOverlay();

    if (overlay) overlay.toggleMinimized();
    else void chrome.runtime.sendMessage({ type: "draw:toggle" });
  };

  /** O que o botão direito oferece, conforme o app esteja aberto ou não. */
  const itensDoMenu = (appId: string): ItemDeMenu[] => {
    if (appId === "draw") {
      if (!desenho) {
        return [{ rotulo: t("panel.drawHere"), acao: alternarDesenho }];
      }

      return [
        {
          rotulo:
            desenho === "on"
              ? t("draw.action.minimize")
              : t("draw.action.restore"),
          acao: alternarDesenho,
        },
        {
          rotulo: t("common.close"),
          perigo: true,
          acao: () => getDrawOverlay()?.close(),
        },
      ];
    }

    if (abertos.includes(appId)) {
      return [
        {
          rotulo: t("common.close"),
          perigo: true,
          acao: () =>
            void chrome.runtime.sendMessage({ type: "close-window", appId }),
        },
      ];
    }

    return [
      {
        rotulo: t("common.open"),
        acao: () =>
          void chrome.runtime.sendMessage({ type: "open-window", appId }),
      },
    ];
  };

  const alternarRecolhido = () => {
    void chrome.storage.local.set({
      [DOCK_STORAGE_KEY]: { ...settings, collapsed: !settings.collapsed },
    });
  };

  const grip = document.createElement("button");
  grip.className = "grip";
  grip.title = t("dock.drag");
  grip.innerHTML = icone(
    settings.position === "bottom" || settings.position === "top"
      ? GRIP_VERTICAL
      : GRIP_HORIZONTAL,
    14
  );
  arrastavel(grip, dock, settings);
  dock.appendChild(grip);

  if (!settings.collapsed) {
    for (const appId of apps) {
      const item = document.createElement("div");
      item.className = "item";

      const botao = document.createElement("button");

      // o desenho não abre janela: o rótulo precisa dizer o que ESTE clique
      // faz, que muda conforme ele esteja aberto, escondido ou desligado
      botao.title =
        appId === "draw"
          ? desenho === "on"
            ? t("draw.action.minimize")
            : desenho === "minimized"
            ? t("draw.action.restore")
            : t("panel.drawHere")
          : t(`app.${appId}`);

      botao.innerHTML = icone(APP_ICON_PATHS[appId]);

      botao.addEventListener("click", () => {
        // desenhar acontece aqui mesmo, nesta página: abrir uma janela seria
        // o contrário do que o botão promete
        if (appId === "draw") alternarDesenho();
        else void chrome.runtime.sendMessage({ type: "open-window", appId });
      });

      botao.addEventListener("contextmenu", (evento) => {
        evento.preventDefault();
        abrirMenu(shadow, botao, horizontal, itensDoMenu(appId));
      });

      item.appendChild(botao);

      // mesma pista do dock da nova aba: bolinha para o que está aberto. O
      // desenho não tem janela para o service worker indexar, então quem
      // responde por ele é o próprio overlay, aqui na página.
      const ativo = appId === "draw" ? desenho !== null : abertos.includes(appId);

      if (ativo) {
        const bolinha = document.createElement("span");
        bolinha.className = desenho === "minimized" && appId === "draw"
          ? "dot dim"
          : "dot";
        item.appendChild(bolinha);
      }

      dock.appendChild(item);
    }

    const separador = document.createElement("div");
    separador.className = "separator";
    dock.appendChild(separador);
  }

  const recolher = document.createElement("button");
  recolher.className = "handle";
  recolher.title = settings.collapsed ? t("dock.expand") : t("dock.collapse");
  recolher.innerHTML = icone(
    settings.collapsed
      ? SETA[settings.position]
      : SETA[
          settings.position === "bottom"
            ? "top"
            : settings.position === "top"
            ? "bottom"
            : settings.position === "left"
            ? "right"
            : "left"
        ],
    14
  );
  recolher.addEventListener("click", alternarRecolhido);
  dock.appendChild(recolher);

  shadow.append(style, dock);
  // fora do <body>: páginas reescrevem o body o tempo todo (SPAs, sobretudo)
  document.documentElement.appendChild(host);
}

const CHAVES = [
  // todas as etiquetas, não só as escolhidas: assim trocar a seleção não
  // depende de uma nova ida ao service worker
  ...DEFAULT_DOCK_APPS.map((appId) => `app.${appId}`),
  "dock.collapse",
  "dock.expand",
  "dock.drag",
  "panel.drawHere",
  "draw.action.minimize",
  "draw.action.restore",
  "common.open",
  "common.close",
];

async function iniciar() {
  const stored = await chrome.storage.local.get([
    DOCK_STORAGE_KEY,
    DOCK_APPS_STORAGE_KEY,
  ]);

  const settings: DockSettings = {
    ...defaultDockSettings(),
    ...(stored[DOCK_STORAGE_KEY] ?? {}),
  };

  if (!settings.enabled) {
    document.getElementById(HOST_ID)?.remove();
    return;
  }

  // o service worker indexa as janelas abertas por app
  let abertos: string[] = [];

  try {
    const sessao = await chrome.storage.session.get("appWindows");
    abertos = Object.keys(sessao.appWindows ?? {});
  } catch {
    // sem acesso ao session: o dock só perde a bolinha
  }

  const apps = visibleDockApps(
    normalizeDockAppsSettings(stored[DOCK_APPS_STORAGE_KEY])
  );

  // esconder todos os apps nos ajustes é um jeito legítimo de dizer "aqui
  // não" — uma barra só com a alça seria ruído em toda página
  if (apps.length === 0) {
    document.getElementById(HOST_ID)?.remove();
    return;
  }

  montar(
    settings,
    apps,
    await fetchStrings(CHAVES),
    abertos,
    getDrawOverlay()?.phase ?? null
  );
}

// mudar a configuração reflete nas abas abertas, sem recarregar
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "session") {
    // abrir ou fechar janela acende e apaga a bolinha
    if ("appWindows" in changes) // abrir, minimizar ou fechar o desenho acende e apaga a bolinha na hora
onDrawOverlayChange(() => void iniciar());

void iniciar();
    return;
  }

  if (area !== "local") return;
  if (
    !(DOCK_STORAGE_KEY in changes) &&
    !(DOCK_APPS_STORAGE_KEY in changes) &&
    !("language" in changes)
  )
    return;

  // abrir, minimizar ou fechar o desenho acende e apaga a bolinha na hora
onDrawOverlayChange(() => void iniciar());

void iniciar();
});

// abrir, minimizar ou fechar o desenho acende e apaga a bolinha na hora
onDrawOverlayChange(() => void iniciar());

void iniciar();
