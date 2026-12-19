/**
 * Desenho da cena no canvas 2D.
 *
 * As duas bibliotecas aqui são de onde vem a aparência de rascunho:
 *
 * - **roughjs** desenha formas com traço trêmulo. A "precisão do traço" do
 *   painel é literalmente o `roughness` dele.
 * - **perfect-freehand** transforma os pontos do lápis num contorno de
 *   largura variável, que afina nas pontas como caneta de verdade.
 *
 * Figuras do roughjs ficam em cache por elemento: recalcular a cada quadro
 * custa caro e, pior, faria o traço mudar enquanto nada muda na tela.
 */
import { RoughCanvas } from "roughjs/bin/canvas";
import type { Drawable, Options } from "roughjs/bin/core";
import getStroke from "perfect-freehand";
import { FONT_STACKS, LINE_HEIGHT, TRANSPARENT } from "./options";
import {
  boundsCenter,
  elementBounds,
  elbowPoints,
  type Bounds,
  type SelectionFrame,
} from "./geometry";
import {
  hasPoints,
  isFreedraw,
  isText,
  type Arrowhead,
  type DrawElement,
  type FontFamilyId,
  type LinearElement,
  type Point,
  type Viewport,
} from "./types";

// ---------------------------------------------------------------- medidas

let measureCtx: CanvasRenderingContext2D | null = null;

export const fontString = (size: number, family: FontFamilyId) =>
  `${size}px ${FONT_STACKS[family]}`;

export function measureText(
  text: string,
  fontSize: number,
  fontFamily: FontFamilyId
) {
  if (!measureCtx) {
    measureCtx = document.createElement("canvas").getContext("2d");
  }

  const lines = text.split("\n");
  let width = 0;

  if (measureCtx) {
    measureCtx.font = fontString(fontSize, fontFamily);
    for (const line of lines) {
      width = Math.max(width, measureCtx.measureText(line || " ").width);
    }
  }

  return {
    width: Math.ceil(width),
    height: Math.ceil(lines.length * fontSize * LINE_HEIGHT),
  };
}

// ------------------------------------------------------- opções do roughjs

/**
 * Figura pequena com traço muito torto vira borrão. A irregularidade cai
 * conforme a forma encolhe; sem isso uma bolinha de 12px sai
 * irreconhecível.
 */
function adjustedRoughness(el: DrawElement) {
  const maxSize = Math.max(Math.abs(el.width), Math.abs(el.height));
  const minSize = Math.min(Math.abs(el.width), Math.abs(el.height));

  if (minSize >= 20 && maxSize >= 50) return el.roughness;

  return Math.min(el.roughness / (maxSize < 10 ? 3 : 2), 2.5);
}

function roughOptions(el: DrawElement, preserveVertices = false): Options {
  const dash: number[] | undefined =
    el.strokeStyle === "dashed"
      ? [8, 8 + el.strokeWidth]
      : el.strokeStyle === "dotted"
      ? [1.5, 6 + el.strokeWidth]
      : undefined;

  const options: Options = {
    seed: el.seed,
    strokeLineDash: dash,
    // traço duplo em cima de tracejado some com o padrão do tracejado
    disableMultiStroke: el.strokeStyle !== "solid",
    strokeWidth:
      el.strokeStyle !== "solid" ? el.strokeWidth + 0.5 : el.strokeWidth,
    stroke: el.strokeColor,
    roughness: adjustedRoughness(el),
    fillStyle: el.fillStyle,
    fillWeight: el.strokeWidth / 2,
    hachureGap: el.strokeWidth * 4,
    preserveVertices,
  };

  if (el.backgroundColor && el.backgroundColor !== TRANSPARENT) {
    options.fill = el.backgroundColor;
  }

  return options;
}

// -------------------------------------------------------------- caminhos

/** Raio dos cantos arredondados, com teto para caixas grandes. */
const cornerRadius = (width: number, height: number) =>
  Math.min(Math.min(Math.abs(width), Math.abs(height)) * 0.25, 32);

function roundedRectPath(w: number, h: number) {
  const r = cornerRadius(w, h);

  return [
    `M ${r} 0`,
    `L ${w - r} 0`,
    `Q ${w} 0 ${w} ${r}`,
    `L ${w} ${h - r}`,
    `Q ${w} ${h} ${w - r} ${h}`,
    `L ${r} ${h}`,
    `Q 0 ${h} 0 ${h - r}`,
    `L 0 ${r}`,
    `Q 0 0 ${r} 0`,
  ].join(" ");
}

/** Polígono com os vértices "cortados" por curvas — usado no losango. */
function roundedPolygonPath(points: Point[], radius: number) {
  const parts: string[] = [];

  for (let i = 0; i < points.length; i++) {
    const previous = points[(i - 1 + points.length) % points.length];
    const current = points[i];
    const next = points[(i + 1) % points.length];

    const towards = (from: Point, to: Point) => {
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const length = Math.hypot(dx, dy) || 1;
      const step = Math.min(radius, length / 2);
      return { x: from.x + (dx / length) * step, y: from.y + (dy / length) * step };
    };

    const start = towards(current, previous);
    const end = towards(current, next);

    parts.push(
      `${i === 0 ? "M" : "L"} ${start.x} ${start.y}`,
      `Q ${current.x} ${current.y} ${end.x} ${end.y}`
    );
  }

  parts.push("Z");
  return parts.join(" ");
}

/** Pontos de uma linha/seta já com o formato escolhido aplicado. */
export function linearPoints(el: LinearElement): Point[] {
  const points = el.points.length > 1 ? el.points : [el.points[0] ?? { x: 0, y: 0 }];
  return el.arrowShape === "elbow" ? elbowPoints(points) : points;
}

// -------------------------------------------------------------- pontas

const ARROWHEAD_BASE = 20;

/** Tamanho da ponta: cresce com a espessura, mas nunca domina a seta. */
function arrowheadSize(el: DrawElement, segment: number) {
  return Math.min(ARROWHEAD_BASE + el.strokeWidth * 4, Math.max(segment * 0.5, 8));
}

function arrowheadShapes(
  rough: RoughCanvas,
  el: LinearElement,
  kind: Arrowhead,
  tip: Point,
  from: Point
): Drawable[] {
  if (kind === "none") return [];

  const angle = Math.atan2(tip.y - from.y, tip.x - from.x);
  const size = arrowheadSize(el, Math.hypot(tip.x - from.x, tip.y - from.y));
  const options = roughOptions(el, true);
  // a ponta é pequena: muito tremor aqui vira rabisco
  const solid: Options = {
    ...options,
    roughness: Math.min(el.roughness, 1),
    fill: el.strokeColor,
    fillStyle: "solid",
    strokeLineDash: undefined,
    disableMultiStroke: true,
  };

  const at = (distance: number, spread: number): Point => ({
    x: tip.x - Math.cos(angle + spread) * distance,
    y: tip.y - Math.sin(angle + spread) * distance,
  });

  switch (kind) {
    case "arrow": {
      const barb = Math.PI / 7;
      const left = at(size, barb);
      const right = at(size, -barb);
      return [
        rough.generator.linearPath([
          [left.x, left.y],
          [tip.x, tip.y],
          [right.x, right.y],
        ], { ...options, roughness: Math.min(el.roughness, 1), strokeLineDash: undefined }),
      ];
    }

    case "triangle":
    case "triangleOutline": {
      const left = at(size, Math.PI / 9);
      const right = at(size, -Math.PI / 9);
      return [
        rough.generator.polygon(
          [
            [tip.x, tip.y],
            [left.x, left.y],
            [right.x, right.y],
          ],
          kind === "triangle"
            ? solid
            : { ...solid, fill: undefined, fillStyle: undefined }
        ),
      ];
    }

    case "bar": {
      const half = size / 2;
      const a = {
        x: tip.x - Math.cos(angle + Math.PI / 2) * half,
        y: tip.y - Math.sin(angle + Math.PI / 2) * half,
      };
      const b = {
        x: tip.x + Math.cos(angle + Math.PI / 2) * half,
        y: tip.y + Math.sin(angle + Math.PI / 2) * half,
      };
      return [
        rough.generator.linearPath([
          [a.x, a.y],
          [b.x, b.y],
        ], { ...options, roughness: Math.min(el.roughness, 1), strokeLineDash: undefined }),
      ];
    }

    case "dot":
      return [rough.generator.circle(tip.x, tip.y, size * 0.7, solid)];

    case "circleOutline":
      return [
        rough.generator.circle(tip.x, tip.y, size * 0.7, {
          ...solid,
          fill: undefined,
          fillStyle: undefined,
        }),
      ];

    case "diamond": {
      const half = size / 2;
      const forward = { x: Math.cos(angle), y: Math.sin(angle) };
      const side = { x: -forward.y, y: forward.x };
      const center = { x: tip.x - forward.x * half, y: tip.y - forward.y * half };

      return [
        rough.generator.polygon(
          [
            [tip.x, tip.y],
            [center.x + side.x * half * 0.8, center.y + side.y * half * 0.8],
            [center.x - forward.x * half, center.y - forward.y * half],
            [center.x - side.x * half * 0.8, center.y - side.y * half * 0.8],
          ],
          solid
        ),
      ];
    }

    default:
      return [];
  }
}

// --------------------------------------------------------------- cache

interface CacheEntry {
  key: string;
  shapes: Drawable[];
}

const shapeCache = new Map<string, CacheEntry>();

const cacheKey = (el: DrawElement) =>
  `${el.version}:${Math.round(el.width)}:${Math.round(el.height)}`;

export function invalidateShape(id: string) {
  shapeCache.delete(id);
}

export function clearShapeCache() {
  shapeCache.clear();
}

/**
 * Figuras do roughjs em coordenadas locais (origem no canto da caixa). Gerar
 * na origem é o que deixa o cache sobreviver a mover o elemento pela tela.
 */
function shapesOf(rough: RoughCanvas, el: DrawElement): Drawable[] {
  const key = cacheKey(el);
  const cached = shapeCache.get(el.id);
  if (cached && cached.key === key) return cached.shapes;

  const width = Math.abs(el.width);
  const height = Math.abs(el.height);
  const generator = rough.generator;
  const options = roughOptions(el);
  let shapes: Drawable[] = [];

  switch (el.type) {
    case "rectangle":
      shapes =
        el.edges === "round" && width > 4 && height > 4
          ? [generator.path(roundedRectPath(width, height), options)]
          : [generator.rectangle(0, 0, width, height, options)];
      break;

    case "diamond": {
      const corners: Point[] = [
        { x: width / 2, y: 0 },
        { x: width, y: height / 2 },
        { x: width / 2, y: height },
        { x: 0, y: height / 2 },
      ];

      shapes =
        el.edges === "round" && width > 8 && height > 8
          ? [
              generator.path(
                roundedPolygonPath(corners, cornerRadius(width, height)),
                options
              ),
            ]
          : [
              generator.polygon(
                corners.map((corner) => [corner.x, corner.y] as [number, number]),
                options
              ),
            ];
      break;
    }

    case "ellipse":
      shapes = [
        generator.ellipse(width / 2, height / 2, width, height, options),
      ];
      break;

    case "line":
    case "arrow": {
      const points = linearPoints(el);
      const coordinates = points.map(
        (point) => [point.x, point.y] as [number, number]
      );

      // `preserveVertices` prende as pontas: sem isso a seta não encosta na
      // própria cabeça e aparece uma fresta
      const lineOptions = roughOptions(el, true);

      shapes =
        el.arrowShape === "curved" && points.length > 2
          ? [generator.curve(coordinates, lineOptions)]
          : [generator.linearPath(coordinates, lineOptions)];

      if (points.length > 1) {
        shapes.push(
          ...arrowheadShapes(
            rough,
            el,
            el.startArrowhead,
            points[0],
            points[1]
          ),
          ...arrowheadShapes(
            rough,
            el,
            el.endArrowhead,
            points[points.length - 1],
            points[points.length - 2]
          )
        );
      }
      break;
    }

    default:
      shapes = [];
  }

  shapeCache.set(el.id, { key, shapes });
  return shapes;
}

// -------------------------------------------------------------- elemento

function strokePath(outline: number[][]) {
  const path = new Path2D();
  if (outline.length < 2) return path;

  path.moveTo(outline[0][0], outline[0][1]);

  for (let i = 0; i < outline.length; i++) {
    const [x0, y0] = outline[i];
    const [x1, y1] = outline[(i + 1) % outline.length];
    path.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
  }

  path.closePath();
  return path;
}

function drawFreedraw(ctx: CanvasRenderingContext2D, el: DrawElement) {
  if (!isFreedraw(el)) return;

  const input = el.points.map((point, index) => [
    point.x,
    point.y,
    el.pressures[index] ?? 0.5,
  ]);

  const outline = getStroke(input, {
    size: el.strokeWidth * 4.25,
    thinning: 0.6,
    smoothing: 0.5,
    streamline: 0.5,
    easing: (t: number) => Math.sin((t * Math.PI) / 2),
    simulatePressure: el.pressures.every((pressure) => pressure === 0.5),
    last: true,
  });

  const path = strokePath(outline as number[][]);

  if (el.backgroundColor !== TRANSPARENT && el.points.length > 2) {
    const area = new Path2D();
    area.moveTo(el.points[0].x, el.points[0].y);
    for (const point of el.points.slice(1)) area.lineTo(point.x, point.y);
    area.closePath();
    ctx.fillStyle = el.backgroundColor;
    ctx.fill(area);
  }

  ctx.fillStyle = el.strokeColor;
  ctx.fill(path);
}

function drawText(ctx: CanvasRenderingContext2D, el: DrawElement) {
  if (!isText(el)) return;

  const lines = el.text.split("\n");
  const lineHeight = el.fontSize * LINE_HEIGHT;

  ctx.font = fontString(el.fontSize, el.fontFamily);
  ctx.fillStyle = el.strokeColor;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign =
    el.textAlign === "center" ? "center" : el.textAlign === "right" ? "right" : "left";

  const anchorX =
    el.textAlign === "center"
      ? el.x + el.width / 2
      : el.textAlign === "right"
      ? el.x + el.width
      : el.x;

  lines.forEach((line, index) => {
    // ~0.79 do corpo é onde fica a linha de base da maioria das fontes
    ctx.fillText(line, anchorX, el.y + index * lineHeight + el.fontSize * 0.79);
  });
}

export function drawElement(
  ctx: CanvasRenderingContext2D,
  rough: RoughCanvas,
  el: DrawElement
) {
  if (el.type !== "text" && el.width === 0 && el.height === 0 && !hasPoints(el)) {
    return;
  }

  const bounds = elementBounds(el);
  const center = boundsCenter(bounds);

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, el.opacity / 100));

  if (el.angle) {
    ctx.translate(center.x, center.y);
    ctx.rotate(el.angle);
    ctx.translate(-center.x, -center.y);
  }

  if (isText(el)) {
    drawText(ctx, el);
    ctx.restore();
    return;
  }

  ctx.translate(bounds.x1, bounds.y1);

  if (isFreedraw(el)) {
    drawFreedraw(ctx, el);
  } else {
    for (const shape of shapesOf(rough, el)) rough.draw(shape);
  }

  ctx.restore();
}

// ----------------------------------------------------------------- cena

export interface RenderOptions {
  /** Elementos que a borracha está prestes a apagar — saem esmaecidos. */
  erasing?: Set<string>;
  frame?: SelectionFrame | null;
  marquee?: Bounds | null;
  /** Realce em volta de cada selecionado, além da moldura. */
  selected?: Set<string>;
  accent?: string;
  /** Não limpar o canvas antes — para pintar por cima de algo já desenhado. */
  skipClear?: boolean;
}

const SELECTION_COLOR = "#6965db";

function strokeBounds(
  ctx: CanvasRenderingContext2D,
  bounds: Bounds,
  zoom: number,
  dashed: boolean
) {
  ctx.lineWidth = 1 / zoom;
  ctx.setLineDash(dashed ? [4 / zoom, 4 / zoom] : []);
  ctx.strokeRect(
    bounds.x1,
    bounds.y1,
    bounds.x2 - bounds.x1,
    bounds.y2 - bounds.y1
  );
  ctx.setLineDash([]);
}

export function renderScene(
  canvas: HTMLCanvasElement,
  rough: RoughCanvas,
  elements: DrawElement[],
  viewport: Viewport,
  options: RenderOptions = {}
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const ratio = window.devicePixelRatio || 1;
  const { zoom, scrollX, scrollY } = viewport;
  const accent = options.accent ?? SELECTION_COLOR;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (!options.skipClear) ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(
    ratio * zoom,
    0,
    0,
    ratio * zoom,
    -scrollX * zoom * ratio,
    -scrollY * zoom * ratio
  );

  for (const el of elements) {
    if (options.erasing?.has(el.id)) {
      ctx.save();
      ctx.globalAlpha = 0.25;
      drawElement(ctx, rough, el);
      ctx.restore();
      continue;
    }

    drawElement(ctx, rough, el);
  }

  ctx.save();
  ctx.strokeStyle = accent;
  ctx.fillStyle = "#ffffff";

  if (options.selected?.size && options.selected.size > 1) {
    for (const el of elements) {
      if (!options.selected.has(el.id)) continue;
      ctx.globalAlpha = 0.5;
      strokeBounds(ctx, elementBounds(el), zoom, true);
    }
    ctx.globalAlpha = 1;
  }

  if (options.marquee) {
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = accent;
    ctx.fillRect(
      options.marquee.x1,
      options.marquee.y1,
      options.marquee.x2 - options.marquee.x1,
      options.marquee.y2 - options.marquee.y1
    );
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#ffffff";
    strokeBounds(ctx, options.marquee, zoom, true);
  }

  const frame = options.frame;

  if (frame) {
    ctx.save();
    ctx.translate(frame.center.x, frame.center.y);
    ctx.rotate(frame.angle);
    ctx.translate(-frame.center.x, -frame.center.y);

    const padding = 6 / zoom;
    strokeBounds(
      ctx,
      {
        x1: frame.bounds.x1 - padding,
        y1: frame.bounds.y1 - padding,
        x2: frame.bounds.x2 + padding,
        y2: frame.bounds.y2 + padding,
      },
      zoom,
      false
    );
    ctx.restore();

    const half = 4 / zoom;

    for (const handle of frame.handles) {
      ctx.beginPath();
      ctx.lineWidth = 1 / zoom;

      if (handle.name === "rotation") {
        ctx.arc(handle.x, handle.y, half, 0, Math.PI * 2);
      } else {
        ctx.rect(handle.x - half, handle.y - half, half * 2, half * 2);
      }

      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

export { RoughCanvas };
