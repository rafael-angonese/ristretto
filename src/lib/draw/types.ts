/**
 * Modelo de cena do Draw — a camada de desenho que o Ristretto põe por cima
 * de qualquer página (e também numa janela de lousa em branco).
 *
 * O vocabulário é o corrente nas lousas de desenho, de propósito: quem já
 * usou uma delas reconhece cada opção do painel sem precisar aprender nada.
 * Os nomes dos campos (`strokeColor`, `fillStyle`, `roughness`...) seguem
 * essa convenção.
 *
 * Duas escolhas estruturais:
 *
 * 1. **Todo elemento carrega o estilo inteiro.** Um texto guarda `fillStyle`
 *    que nunca usa. Em troca, mudar a ferramenta nunca precisa adivinhar
 *    quais campos existem, e a serialização é um JSON plano.
 * 2. **Pontos são locais.** Linhas, setas e traços de lápis guardam pontos
 *    relativos a `x`/`y`, então mover o elemento é mexer em dois números.
 */

export const DRAW_TOOLS = [
  "selection",
  "rectangle",
  "diamond",
  "ellipse",
  "arrow",
  "line",
  "freedraw",
  "text",
  "eraser",
] as const;

export type DrawTool = (typeof DRAW_TOOLS)[number];

/** Ferramentas que criam algo — a seleção e a borracha não criam. */
export type ElementType = Exclude<DrawTool, "selection" | "eraser">;

export type FillStyle = "hachure" | "cross-hatch" | "solid";
export type StrokeStyle = "solid" | "dashed" | "dotted";
export type EdgeStyle = "sharp" | "round";
/** Formato da seta/linha: reta, curva suave ou cotovelo (90°). */
export type ArrowShape = "sharp" | "curved" | "elbow";
export type Arrowhead =
  | "none"
  | "arrow"
  | "triangle"
  | "triangleOutline"
  | "bar"
  | "dot"
  | "circleOutline"
  | "diamond";
export type TextAlignment = "left" | "center" | "right";
export type FontFamilyId = "hand" | "normal" | "code";

export interface Point {
  x: number;
  y: number;
}

/**
 * O estado do painel de propriedades. É o que a ferramenta usa ao criar o
 * próximo elemento e o que o elemento selecionado devolve para a tela.
 */
export interface DrawStyle {
  strokeColor: string;
  /** `"transparent"` é um valor legítimo: forma sem preenchimento. */
  backgroundColor: string;
  fillStyle: FillStyle;
  /** 1 fino · 2 médio · 4 grosso. */
  strokeWidth: number;
  strokeStyle: StrokeStyle;
  /** Precisão do traço: 0 arquiteto · 1 artista · 2 cartunista. */
  roughness: number;
  /** 0 a 100. */
  opacity: number;
  edges: EdgeStyle;
  arrowShape: ArrowShape;
  startArrowhead: Arrowhead;
  endArrowhead: Arrowhead;
  fontFamily: FontFamilyId;
  fontSize: number;
  textAlign: TextAlignment;
}

interface ElementBase extends DrawStyle {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Radianos. Gira em torno do centro da caixa. */
  angle: number;
  /**
   * Semente do roughjs. Sem ela o traço "desenhado à mão" seria sorteado de
   * novo a cada quadro e a figura ficaria tremendo na tela.
   */
  seed: number;
  /**
   * Sobe a cada edição. O renderizador guarda a figura do roughjs em cache e
   * usa isto para saber quando recalcular.
   */
  version: number;
}

export interface ShapeElement extends ElementBase {
  type: "rectangle" | "diamond" | "ellipse";
}

export interface LinearElement extends ElementBase {
  type: "line" | "arrow";
  /** Relativos a `x`/`y`. O primeiro é sempre `{ x: 0, y: 0 }`. */
  points: Point[];
}

export interface FreedrawElement extends ElementBase {
  type: "freedraw";
  points: Point[];
  /** Pressão por ponto (0 a 1), para o traço afinar nas pontas. */
  pressures: number[];
}

export interface TextElement extends ElementBase {
  type: "text";
  text: string;
}

export type DrawElement =
  | ShapeElement
  | LinearElement
  | FreedrawElement
  | TextElement;

export const isLinear = (el: DrawElement): el is LinearElement =>
  el.type === "line" || el.type === "arrow";

export const isFreedraw = (el: DrawElement): el is FreedrawElement =>
  el.type === "freedraw";

export const isText = (el: DrawElement): el is TextElement =>
  el.type === "text";

export const hasPoints = (
  el: DrawElement
): el is LinearElement | FreedrawElement => isLinear(el) || isFreedraw(el);

export const isShape = (el: DrawElement): el is ShapeElement =>
  el.type === "rectangle" || el.type === "diamond" || el.type === "ellipse";

/** O que vai para o storage. `version` abre espaço para migrar depois. */
export interface DrawScene {
  version: 1;
  elements: DrawElement[];
}

/** Janela visível sobre a cena. Em cima de uma página, segue o scroll dela. */
export interface Viewport {
  scrollX: number;
  scrollY: number;
  zoom: number;
}
