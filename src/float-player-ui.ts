/**
 * Injetado na janela do Mini Player logo depois que ela carrega — seja um
 * vídeo do YouTube ou qualquer outro site.
 *
 * Põe no topo da página a mesma barra que as janelas do Ristretto têm — nome
 * à esquerda, botão de fixar à direita — para a janela não parecer uma página
 * solta do navegador.
 *
 * Além do visual, é o lugar certo para o botão: o clique acontece DENTRO da
 * página do vídeo, que é o cenário em que o Chrome concede a ativação do
 * usuário sem ressalva — o mesmo de onde a extensão de PiP do Google age.
 */
import { floatPlayerInPage } from "@/lib/float-player";
import {
  fetchStrings,
  formatString,
  type RemoteStrings,
} from "@/lib/i18n/remote";

const BAR_ID = "ristretto-player-bar";

/**
 * Com o vídeo flutuando, a janela grande do player só atrapalha — some ela,
 * e traz de volta quando o vídeo voltar. Quem mexe em janela é o service
 * worker; daqui só sai o aviso.
 */
function avisarServiceWorker(type: "youtube:minimize" | "youtube:focus") {
  try {
    void chrome.runtime.sendMessage({ type });
  } catch {
    // script injetado sem canal com a extensão: segue sem minimizar
  }
}
const BAR_HEIGHT = 32;

const PIN_ICON = `<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>`;

const PIN_OFF_ICON = `<path d="M12 17v5"/><path d="M15 9.34V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H7.89"/><path d="m2 2 20 20"/><path d="M9 9v1.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h11"/>`;

function icon(paths: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
}

/**
 * O monograma da marca, numa cor só — mesma redução do `RistrettoGlyph`.
 *
 * A barra aparece por cima de uma página que não é nossa; sem a marca ela é
 * só uma faixa preta que o usuário não sabe de onde veio.
 */
function brandMark() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 256 256" fill="none" stroke="currentColor" stroke-width="42" stroke-linecap="round" aria-hidden="true"><path d="M78 48 V208"/><path d="M78 140 A86 86 0 0 1 178.93 55.31"/></svg>`;
}

const CHAVES = [
  "bar.pin",
  "bar.unpin",
  "bar.pinned",
  "bar.loading",
  "bar.failed",
  "bar.failedUnknown",
];

function mount(strings: RemoteStrings) {
  if (document.getElementById(BAR_ID)) return;

  const t = (key: string, vars?: Record<string, string>) =>
    formatString(strings[key], vars);

  const bar = document.createElement("div");
  bar.id = BAR_ID;
  bar.style.cssText = [
    "position:fixed",
    "top:0",
    "left:0",
    "right:0",
    `height:${BAR_HEIGHT}px`,
    "z-index:2147483647",
    "display:flex",
    "align-items:center",
    "gap:8px",
    "padding:0 12px",
    "box-sizing:border-box",
    "background:#09090b",
    "border-bottom:1px solid rgba(255,255,255,.08)",
    "font:500 11px/1 system-ui,-apple-system,sans-serif",
    "color:rgba(255,255,255,.55)",
  ].join(";");

  const site = location.hostname.replace(/^www\./, "");

  const marca = document.createElement("span");
  marca.innerHTML = brandMark();
  marca.title = "Ristretto";
  marca.style.cssText =
    "display:flex;align-items:center;flex:none;color:#FFF9F0;opacity:.9";

  const title = document.createElement("span");
  title.textContent = site;
  title.style.cssText = "flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap";

  const button = document.createElement("button");
  button.type = "button";
  button.title = t("bar.pin");
  button.innerHTML = icon(PIN_ICON);
  button.style.cssText = [
    "display:flex",
    "align-items:center",
    "justify-content:center",
    "width:24px",
    "height:24px",
    "padding:0",
    "border:0",
    "border-radius:6px",
    "background:transparent",
    "color:rgba(255,255,255,.65)",
    "cursor:pointer",
    "transition:background .15s ease,color .15s ease",
  ].join(";");

  button.addEventListener("mouseenter", () => {
    button.style.background = "rgba(255,255,255,.08)";
    button.style.color = "#fff";
  });
  button.addEventListener("mouseleave", () => {
    button.style.background = "transparent";
    sync();
  });

  const sync = () => {
    const ativo =
      !!document.pictureInPictureElement ||
      !!window.documentPictureInPicture?.window;

    button.innerHTML = icon(ativo ? PIN_OFF_ICON : PIN_ICON);
    button.title = ativo ? t("bar.unpin") : t("bar.pin");
    button.style.color = ativo ? "#a5b4fc" : "rgba(255,255,255,.65)";
    title.textContent = ativo ? t("bar.pinned", { site }) : site;
  };

  button.addEventListener("click", async () => {
    button.disabled = true;

    try {
      const result = await floatPlayerInPage();

      if (result.ok) {
        avisarServiceWorker(
          result.toggled ? "youtube:focus" : "youtube:minimize"
        );
        sync();
        return;
      }

      // o motivo fica visível por alguns segundos antes de voltar ao normal
      title.textContent = result.ready
        ? t("bar.failed", { site, error: result.error ?? t("bar.failedUnknown") })
        : t("bar.loading", { site });

      setTimeout(sync, 4000);
    } finally {
      button.disabled = false;
    }
  });

  bar.append(marca, title, button);

  // fora do <body>: o YouTube reescreve bastante coisa lá dentro
  document.documentElement.appendChild(bar);

  // empurra a página para baixo da barra; o cabeçalho do YouTube é fixo e
  // ignora padding, por isso a regra extra
  const push = document.createElement("style");
  push.textContent = `
    html { padding-top: ${BAR_HEIGHT}px !important; box-sizing: border-box; }
    ytd-app #masthead-container.ytd-app { top: ${BAR_HEIGHT}px !important; }
  `;
  document.documentElement.appendChild(push);

  document.addEventListener("enterpictureinpicture", sync, true);

  // fechar a janelinha flutuante pelo X também precisa devolver a janela
  document.addEventListener(
    "leavepictureinpicture",
    () => {
      avisarServiceWorker("youtube:focus");
      sync();
    },
    true
  );

  sync();
}

void fetchStrings(CHAVES).then((strings) => {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => mount(strings), {
      once: true,
    });
  } else {
    mount(strings);
  }
});
