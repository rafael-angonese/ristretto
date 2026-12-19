/**
 * Paletas, degraus e padrões do painel de propriedades.
 *
 * Os valores seguem a convenção das lousas de traço à mão (cores do Open
 * Color, 1/2/4 de espessura, 16/20/28/36 de fonte) — a estética mora tanto
 * nestes números quanto no renderizador.
 */
import type {
  Arrowhead,
  DrawElement,
  DrawStyle,
  ElementType,
  FillStyle,
  FontFamilyId,
  Point,
  StrokeStyle,
} from "./types";

export const TRANSPARENT = "transparent";

/** Cores de contorno — Open Color 700/800. */
export const STROKE_PALETTE = [
  "#1e1e1e",
  "#e03131",
  "#2f9e44",
  "#1971c2",
  "#f08c00",
];

/** Cores de fundo — tons 100, claros o bastante para o traço continuar legível. */
export const BACKGROUND_PALETTE = [
  TRANSPARENT,
  "#ffc9c9",
  "#b2f2bb",
  "#a5d8ff",
  "#ffec99",
];

export const FILL_STYLES: FillStyle[] = ["hachure", "cross-hatch", "solid"];
export const STROKE_STYLES: StrokeStyle[] = ["solid", "dashed", "dotted"];
export const STROKE_WIDTHS = [1, 2, 4];
/** Precisão do traço: quanto maior, mais torto o roughjs desenha. */
export const ROUGHNESS_LEVELS = [0, 1, 2];
export const FONT_SIZES = [16, 20, 28, 36];
export const OPACITY_STEP = 10;

export const ARROWHEADS: Arrowhead[] = [
  "none",
  "arrow",
  "triangle",
  "triangleOutline",
  "bar",
  "dot",
  "circleOutline",
  "diamond",
];

/**
 * A Excalifont já vem com a extensão (OFL-1.1, com a licença embutida no
 * próprio arquivo). Nas páginas dos outros ela é registrada em runtime —
 * ver `loadDrawFonts`.
 */
export const FONT_STACKS: Record<FontFamilyId, string> = {
  hand: '"Excalifont", "Segoe UI Emoji", "Comic Sans MS", cursive',
  normal: '"Satoshi", "Helvetica Neue", Helvetica, Arial, sans-serif',
  code: 'ui-monospace, SFMono-Regular, "JetBrains Mono", Consolas, monospace',
};

/** Entrelinha do texto no canvas. */
export const LINE_HEIGHT = 1.25;

export const DEFAULT_STYLE: DrawStyle = {
  strokeColor: STROKE_PALETTE[0],
  backgroundColor: TRANSPARENT,
  fillStyle: "hachure",
  strokeWidth: 2,
  strokeStyle: "solid",
  roughness: 1,
  opacity: 100,
  edges: "round",
  arrowShape: "sharp",
  startArrowhead: "none",
  endArrowhead: "arrow",
  fontFamily: "hand",
  fontSize: 20,
  textAlign: "left",
};

/**
 * Quais seções do painel fazem sentido para cada ferramenta.
 *
 * Mostrar "pontas da seta" com o retângulo escolhido é ruído; esconder é o
 * que mantém o painel curto em cima da página de outra pessoa.
 */
export interface StyleSections {
  stroke: boolean;
  background: boolean;
  fillStyle: boolean;
  strokeWidth: boolean;
  strokeStyle: boolean;
  roughness: boolean;
  edges: boolean;
  arrowShape: boolean;
  arrowheads: boolean;
  font: boolean;
  opacity: boolean;
}

export function sectionsFor(types: ElementType[]): StyleSections {
  const has = (...wanted: ElementType[]) =>
    types.some((type) => wanted.includes(type));

  const fillable = has("rectangle", "diamond", "ellipse");
  const textual = has("text");

  return {
    stroke: true,
    // o lápis também aceita fundo (preenche a área que o traço fecha), mas
    // não hachura: num rabisco o padrão não se lê
    background: fillable || has("freedraw"),
    fillStyle: fillable,
    strokeWidth: !textual || types.length > 1,
    strokeStyle: has("rectangle", "diamond", "ellipse", "line", "arrow"),
    roughness: !textual || types.length > 1,
    edges: has("rectangle", "diamond"),
    arrowShape: has("line", "arrow"),
    // pontas são coisa de seta: uma linha com ponta vira seta, e aí a
    // ferramenta é outra
    arrowheads: has("arrow"),
    font: textual,
    opacity: true,
  };
}

export const randomSeed = () => Math.floor(Math.random() * 2 ** 31);

const randomId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;

export function createElement(
  type: ElementType,
  x: number,
  y: number,
  style: DrawStyle
): DrawElement {
  const base = {
    id: randomId(),
    x,
    y,
    width: 0,
    height: 0,
    angle: 0,
    seed: randomSeed(),
    version: 1,
    ...style,
  };

  switch (type) {
    case "line":
      // a linha nasce limpa, mesmo com uma ponta escolhida para as setas
      return {
        ...base,
        type,
        points: [{ x: 0, y: 0 }],
        startArrowhead: "none",
        endArrowhead: "none",
      };
    case "arrow":
      return { ...base, type, points: [{ x: 0, y: 0 }] };
    case "freedraw":
      return { ...base, type, points: [{ x: 0, y: 0 }], pressures: [0.5] };
    case "text":
      return { ...base, type, text: "" };
    default:
      return { ...base, type };
  }
}

/** Cópia profunda o bastante: só os pontos são aninhados. */
export function cloneElement<T extends DrawElement>(el: T): T {
  const copy = { ...el } as DrawElement;

  if ("points" in copy) {
    copy.points = copy.points.map((point: Point) => ({ ...point }));
  }

  if ("pressures" in copy) copy.pressures = [...copy.pressures];

  return copy as T;
}

/** Marca o elemento como alterado, para o cache do renderizador soltar. */
export function touch<T extends DrawElement>(el: T): T {
  el.version += 1;
  return el;
}
