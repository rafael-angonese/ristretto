/**
 * Modo desenho sobre a página — o content script do Draw.
 *
 * Diferente do dock, este script **não** fica registrado: ele é injetado sob
 * demanda (`chrome.scripting.executeScript`) quando a pessoa pede para
 * desenhar. Isso tem duas consequências boas: nada roda nas páginas enquanto
 * o recurso não é usado, e o peso do roughjs só chega quando serve para algo.
 *
 * Como o mesmo arquivo é executado de novo a cada acionamento, a primeira
 * coisa que ele faz é procurar uma instância viva: achou, desliga. É o que
 * transforma "injetar" em "alternar".
 */
import {
  copyCanvas,
  createDrawBoard,
  downloadCanvas,
  ensureHandFont,
  parseScene,
  type DrawBoard,
} from "@/lib/draw/board";
import { DRAW_STRING_KEYS } from "@/lib/draw/strings";
import {
  announceDrawOverlay,
  getDrawOverlay,
  setDrawOverlay,
  type DrawOverlayHandle,
} from "@/lib/draw/overlay-state";
import { fetchStrings, type RemoteStrings } from "@/lib/i18n/remote";
import type { DrawScene } from "@/lib/draw/types";

const HOST_ID = "ristretto-draw-overlay";

/** Uma cena por endereço, sem a âncora — recarregar a aba não apaga nada. */
const sceneKey = () => `draw:scene:${location.href.split("#")[0]}`.slice(0, 180);

/** Teto de segurança: cena gigante não vale ocupar o storage da sessão. */
const MAX_SCENE_BYTES = 400_000;

async function restoreScene() {
  try {
    const key = sceneKey();
    const stored = await chrome.storage.session.get(key);
    return parseScene(stored[key]);
  } catch {
    return [];
  }
}

function persistScene(scene: DrawScene) {
  try {
    const payload = JSON.stringify(scene);
    if (payload.length > MAX_SCENE_BYTES) return;

    void chrome.storage.session.set({ [sceneKey()]: scene });
  } catch {
    // storage cheio ou sem acesso: o desenho segue vivo na tela
  }
}

const loadImage = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });

/**
 * PNG da área visível com os desenhos por cima.
 *
 * A captura vem do service worker (`captureVisibleTab`), e a interface do
 * Draw é escondida antes do clique para não aparecer na imagem — as figuras
 * voltam depois, redesenhadas no canvas de exportação.
 */
async function exportWithPage(board: DrawBoard, host: HTMLElement) {
  host.style.visibility = "hidden";

  // dois quadros: um para o estilo valer, outro para o compositor pintar
  await new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  );

  let shot: string | null = null;

  try {
    const response = (await chrome.runtime.sendMessage({
      type: "draw:capture",
    })) as { dataUrl?: string } | undefined;

    shot = response?.dataUrl ?? null;
  } catch {
    shot = null;
  }

  host.style.visibility = "";

  if (!shot) {
    // sem captura (permissão negada, página protegida): exporta só o desenho
    const onlyDrawing = board.engine.exportCanvas();
    if (onlyDrawing) downloadCanvas(onlyDrawing, filename());
    return;
  }

  const image = await loadImage(shot);
  if (!image) return;

  const ratio = window.devicePixelRatio || 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  board.engine.renderOnto(canvas, board.engine.getViewport());

  downloadCanvas(canvas, filename());
}

function filename() {
  const host = location.hostname.replace(/^www\./, "") || "pagina";
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  return `ristretto-${host}-${stamp}.png`;
}

async function mount() {
  const strings: RemoteStrings = await fetchStrings([...DRAW_STRING_KEYS]);
  const t = (key: string) => strings[key] || key.split(".").pop() || key;

  await ensureHandFont(
    chrome.runtime.getURL("fonts/Excalifont-Regular.woff2")
  );

  const host = document.createElement("div");
  host.id = HOST_ID;

  const board = createDrawBoard({
    host,
    mode: "page",
    t,
    initialElements: await restoreScene(),
    onSceneChange: persistScene,
    onExit: () => teardown(),
    onExport: () => void exportWithPage(board, host),
    onCopy: () => {
      const canvas = board.engine.exportCanvas({ background: "#ffffff" });
      if (canvas) void copyCanvas(canvas);
    },
  });

  function teardown() {
    setDrawOverlay(null);
    delete document.documentElement.dataset.ristrettoDrawing;
    board.destroy();
  }

  const handle: DrawOverlayHandle = {
    phase: "on",
    toggleMinimized: () => {
      const minimized = !board.isMinimized();
      board.setMinimized(minimized);
      handle.phase = minimized ? "minimized" : "on";
      announceDrawOverlay();
    },
    close: teardown,
  };

  setDrawOverlay(handle);

  // fora do <body>: SPAs reescrevem o body e levariam o overlay junto
  document.documentElement.appendChild(host);

  // a fonte pode chegar depois do primeiro quadro
  void document.fonts?.ready.then(() => board.engine.render());
}

/**
 * Alternar é a única entrada deste arquivo.
 *
 * Acionar de novo **minimiza** em vez de fechar — é o que faz o ícone do dock
 * se comportar como barra de tarefas, igual aos outros apps: abre, esconde,
 * traz de volta. Fechar de verdade é o X da barra ou o Esc, e aí a cena fica
 * guardada na sessão.
 *
 * A marca no `<html>` é síncrona de propósito: `mount()` é assíncrono (espera
 * traduções e fonte), e dois acionamentos rápidos montariam dois overlays
 * antes de o primeiro registrar a instância.
 */
const MOUNT_FLAG = "ristrettoDrawing";
const existing = getDrawOverlay();

if (existing) {
  existing.toggleMinimized();
} else if (!document.documentElement.dataset[MOUNT_FLAG]) {
  document.documentElement.dataset[MOUNT_FLAG] = "1";

  void mount().catch((error) => {
    // sem limpar a marca, a página ficaria para sempre sem modo desenho
    delete document.documentElement.dataset[MOUNT_FLAG];
    console.error("[ristretto] falha ao abrir o modo desenho:", error);
  });
}
