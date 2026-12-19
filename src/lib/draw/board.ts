/**
 * Monta o Draw inteiro — canvas, barra e persistência — dentro de um shadow
 * root.
 *
 * É o ponto de encontro entre os dois usos: o `overlay-draw` (content script)
 * e o app `draw` da extensão. Os dois entregam um elemento hospedeiro e uma
 * função de tradução; o resto é igual.
 */
import { DrawEngine, type EngineState } from "./engine";
import { DrawToolbar, type Translate } from "./toolbar";
import { DRAW_CSS } from "./styles";
import { FONT_STACKS } from "./options";
import type { DrawElement, DrawScene } from "./types";

export interface DrawBoardOptions {
  host: HTMLElement;
  mode: "page" | "board";
  t: Translate;
  initialElements?: DrawElement[];
  onSceneChange?: (scene: DrawScene) => void;
  onExit?: () => void;
  /** Substitui a exportação padrão (o overlay junta a captura da página). */
  onExport?: () => void;
  onCopy?: () => void;
  /** Força claro ou escuro; sem isso, segue o tema do sistema. */
  theme?: "light" | "dark";
}

export interface DrawBoard {
  engine: DrawEngine;
  toolbar: DrawToolbar;
  setTheme: (theme: "light" | "dark" | undefined) => void;
  /** Esconde tudo sem desmontar: a cena e o histórico esperam o retorno. */
  setMinimized: (minimized: boolean) => void;
  isMinimized: () => boolean;
  destroy: () => void;
}

const SAVE_DEBOUNCE = 400;

export function createDrawBoard(options: DrawBoardOptions): DrawBoard {
  const { host, mode } = options;

  if (mode === "page") {
    host.style.cssText =
      "position:fixed;inset:0;z-index:2147483646;pointer-events:none;";
  } else {
    host.style.cssText = "position:relative;display:block;width:100%;height:100%;";
  }

  const shadow = host.shadowRoot ?? host.attachShadow({ mode: "open" });
  shadow.textContent = "";

  const style = document.createElement("style");
  style.textContent = DRAW_CSS;

  const root = document.createElement("div");
  root.className = "draw-root";
  root.dataset.mode = mode;
  if (options.theme) root.dataset.theme = options.theme;

  const canvas = document.createElement("canvas");
  canvas.className = "draw-canvas";

  const layer = document.createElement("div");
  layer.className = "draw-layer";

  root.append(canvas, layer);
  shadow.append(style, root);

  let saveTimer: number | undefined;
  // o motor nasce antes da barra e avisa mudanças de estado; a referência
  // fica mutável para o primeiro aviso não esbarrar na barra ainda por criar
  let toolbar: DrawToolbar | null = null;

  const engine = new DrawEngine({
    canvas,
    layer,
    mode,
    onEscape: options.onExit,
    onState: (state: EngineState) => toolbar?.update(state),
    onSceneChange: (elements) => {
      if (!options.onSceneChange) return;

      window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(() => {
        options.onSceneChange?.({ version: 1, elements });
      }, SAVE_DEBOUNCE);
    },
  });

  toolbar = new DrawToolbar({
    root,
    engine,
    mode,
    t: options.t,
    onExit: options.onExit,
    onExport:
      options.onExport ??
      (() => {
        const exported = engine.exportCanvas({ background: "#ffffff" });
        if (exported) downloadCanvas(exported, "ristretto-draw.png");
      }),
    onCopy: options.onCopy,
  });

  if (options.initialElements?.length) {
    engine.loadElements(options.initialElements);
  }

  // o canvas só tem tamanho depois do primeiro layout
  requestAnimationFrame(() => engine.resize());

  let minimized = false;

  return {
    engine,
    toolbar,
    setTheme: (theme) => {
      if (theme) root.dataset.theme = theme;
      else delete root.dataset.theme;
    },
    setMinimized: (next) => {
      minimized = next;
      host.style.display = next ? "none" : "";
      engine.setSuspended(next);
      // escondido o canvas perde as medidas; ao voltar, refaz
      if (!next) engine.resize();
    },
    isMinimized: () => minimized,
    destroy: () => {
      window.clearTimeout(saveTimer);
      engine.destroy();
      host.remove();
    },
  };
}

export function downloadCanvas(canvas: HTMLCanvasElement, filename: string) {
  canvas.toBlob((blob) => {
    if (!blob) return;

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();

    // revogar na hora às vezes cancela o download em andamento
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }, "image/png");
}

export async function copyCanvas(canvas: HTMLCanvasElement) {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png")
  );

  if (!blob || !navigator.clipboard?.write) return false;

  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Registra a Excalifont no documento.
 *
 * Precisa ser no documento, não no shadow root: `@font-face` dentro de shadow
 * é ignorado, e o canvas só enxerga fontes registradas no documento.
 *
 * O carregamento é por **bytes**, não por URL: fonte é recurso sujeito a CORS,
 * e um `url(chrome-extension://...)` dentro da página de outra origem depende
 * de o navegador liberar o cabeçalho. O content script, por outro lado, pode
 * buscar os próprios arquivos da extensão sem essa conversa.
 */
export async function ensureHandFont(url: string) {
  const family = "Excalifont";

  if (typeof FontFace === "undefined" || !document.fonts) return;

  for (const loaded of document.fonts) {
    if (loaded.family === family) return;
  }

  const build = async () => {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(String(response.status));
      return new FontFace(family, await response.arrayBuffer());
    } catch {
      // sem o fetch sobra o caminho direto, que funciona nas páginas da
      // própria extensão
      return new FontFace(family, `url("${url}") format("woff2")`);
    }
  };

  try {
    const face = await build();
    await face.load();
    document.fonts.add(face);
  } catch {
    // sem a fonte à mão o texto cai no fallback do FONT_STACKS
  }
}

export const HAND_FONT_STACK = FONT_STACKS.hand;

/**
 * Lê uma cena guardada sem confiar nela.
 *
 * O que vem do storage pode ter sido escrito por uma versão anterior, ou ter
 * chegado truncado. Um elemento sem os pontos que o seu tipo exige derruba o
 * renderizador no primeiro quadro — melhor deixá-lo de fora.
 */
export function parseScene(raw: unknown): DrawElement[] {
  if (!raw || typeof raw !== "object") return [];

  const scene = raw as Partial<DrawScene>;
  if (!Array.isArray(scene.elements)) return [];

  return scene.elements.filter((candidate): candidate is DrawElement => {
    if (!candidate || typeof candidate !== "object") return false;

    const el = candidate as DrawElement;
    if (typeof el.id !== "string" || typeof el.type !== "string") return false;
    if (typeof el.x !== "number" || typeof el.y !== "number") return false;

    if (el.type === "text") return typeof el.text === "string";

    if (el.type === "freedraw") {
      return Array.isArray(el.points) && Array.isArray(el.pressures);
    }

    if (el.type === "line" || el.type === "arrow") {
      return Array.isArray(el.points) && el.points.length > 0;
    }

    return true;
  });
}
