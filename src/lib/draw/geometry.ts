/**
 * Contas de geometria da cena: caixas, acerto do ponteiro, alças e resize.
 *
 * Tudo aqui é puro — recebe elementos e pontos, devolve números. O elemento é
 * sempre guardado **sem rotação**; `angle` só gira na hora de desenhar e de
 * testar o ponteiro. Isso mantém `x/y/width/height` fáceis de raciocinar e
 * concentra a trigonometria neste arquivo.
 */
import { cloneElement, touch } from "./options";
import {
  hasPoints,
  isFreedraw,
  isText,
  type DrawElement,
  type Point,
} from "./types";

export interface Bounds {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export const boundsWidth = (b: Bounds) => b.x2 - b.x1;
export const boundsHeight = (b: Bounds) => b.y2 - b.y1;
export const boundsCenter = (b: Bounds): Point => ({
  x: (b.x1 + b.x2) / 2,
  y: (b.y1 + b.y2) / 2,
});

/** Gira `p` em torno de `center` por `angle` radianos. */
export function rotatePoint(p: Point, center: Point, angle: number): Point {
  if (!angle) return { x: p.x, y: p.y };

  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = p.x - center.x;
  const dy = p.y - center.y;

  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

/** Caixa do elemento sem considerar a rotação. */
export function elementBounds(el: DrawElement): Bounds {
  return {
    x1: Math.min(el.x, el.x + el.width),
    y1: Math.min(el.y, el.y + el.height),
    x2: Math.max(el.x, el.x + el.width),
    y2: Math.max(el.y, el.y + el.height),
  };
}

/** Os quatro cantos já girados, na ordem NO, NE, SE, SO. */
export function elementCorners(el: DrawElement): Point[] {
  const b = elementBounds(el);
  const center = boundsCenter(b);

  return [
    { x: b.x1, y: b.y1 },
    { x: b.x2, y: b.y1 },
    { x: b.x2, y: b.y2 },
    { x: b.x1, y: b.y2 },
  ].map((corner) => rotatePoint(corner, center, el.angle));
}

/** Caixa alinhada aos eixos que cobre um conjunto (já com rotação). */
export function unionBounds(elements: DrawElement[]): Bounds | null {
  if (!elements.length) return null;

  let x1 = Infinity;
  let y1 = Infinity;
  let x2 = -Infinity;
  let y2 = -Infinity;

  for (const el of elements) {
    for (const corner of elementCorners(el)) {
      x1 = Math.min(x1, corner.x);
      y1 = Math.min(y1, corner.y);
      x2 = Math.max(x2, corner.x);
      y2 = Math.max(y2, corner.y);
    }
  }

  return { x1, y1, x2, y2 };
}

/**
 * Recalcula `x/y/width/height` a partir dos pontos e reancora os pontos em
 * zero. Depois de arrastar uma linha, é isso que mantém caixa e pontos
 * contando a mesma história.
 */
export function normalizePoints(el: DrawElement) {
  if (!hasPoints(el)) return;

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const point of el.points) {
    minX = Math.min(minX, point.x);
    minY = Math.min(minY, point.y);
    maxX = Math.max(maxX, point.x);
    maxY = Math.max(maxY, point.y);
  }

  if (!Number.isFinite(minX)) return;

  for (const point of el.points) {
    point.x -= minX;
    point.y -= minY;
  }

  el.x += minX;
  el.y += minY;
  el.width = maxX - minX;
  el.height = maxY - minY;
}

// ------------------------------------------------------------- acerto do mouse

function distanceToSegment(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared === 0) return Math.hypot(p.x - a.x, p.y - a.y);

  const t = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSquared)
  );

  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function distanceToPolyline(p: Point, points: Point[]) {
  if (points.length === 1) return Math.hypot(p.x - points[0].x, p.y - points[0].y);

  let min = Infinity;

  for (let i = 1; i < points.length; i++) {
    min = Math.min(min, distanceToSegment(p, points[i - 1], points[i]));
  }

  return min;
}

function pointInPolygon(p: Point, polygon: Point[]) {
  let inside = false;

  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i];
    const b = polygon[j];

    if (
      a.y > p.y !== b.y > p.y &&
      p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x
    ) {
      inside = !inside;
    }
  }

  return inside;
}

const isFilled = (el: DrawElement) =>
  el.backgroundColor !== "transparent" && el.backgroundColor !== "";

/**
 * O ponteiro acertou este elemento?
 *
 * Forma vazada só responde perto da borda — é a convenção numa lousa, e é o
 * que permite clicar "dentro" de um retângulo para pegar o que está atrás.
 */
export function hitTest(
  el: DrawElement,
  scenePoint: Point,
  threshold: number
): boolean {
  const b = elementBounds(el);
  const center = boundsCenter(b);
  // desfaz a rotação: daqui para baixo o elemento está deitado nos eixos
  const p = rotatePoint(scenePoint, center, -el.angle);

  if (isText(el)) {
    return (
      p.x >= b.x1 - threshold &&
      p.x <= b.x2 + threshold &&
      p.y >= b.y1 - threshold &&
      p.y <= b.y2 + threshold
    );
  }

  if (hasPoints(el)) {
    const points = el.points.map((point) => ({
      x: el.x + point.x,
      y: el.y + point.y,
    }));

    if (isFreedraw(el) && isFilled(el) && points.length > 2) {
      if (pointInPolygon(p, points)) return true;
    }

    return (
      distanceToPolyline(p, points) <= threshold + el.strokeWidth / 2
    );
  }

  const inside =
    p.x >= b.x1 && p.x <= b.x2 && p.y >= b.y1 && p.y <= b.y2;

  if (el.type === "ellipse") {
    const rx = Math.max(boundsWidth(b) / 2, 0.001);
    const ry = Math.max(boundsHeight(b) / 2, 0.001);
    const normalized =
      ((p.x - center.x) / rx) ** 2 + ((p.y - center.y) / ry) ** 2;

    if (isFilled(el)) return normalized <= 1;

    // anel de tolerância em volta da curva, em escala do próprio raio
    const slack = threshold / Math.min(rx, ry);
    return Math.abs(Math.sqrt(normalized) - 1) <= slack;
  }

  if (el.type === "diamond") {
    const corners = [
      { x: center.x, y: b.y1 },
      { x: b.x2, y: center.y },
      { x: center.x, y: b.y2 },
      { x: b.x1, y: center.y },
    ];

    if (isFilled(el)) return pointInPolygon(p, corners);

    return distanceToPolyline(p, [...corners, corners[0]]) <= threshold;
  }

  if (isFilled(el)) return inside;

  const outline = [
    { x: b.x1, y: b.y1 },
    { x: b.x2, y: b.y1 },
    { x: b.x2, y: b.y2 },
    { x: b.x1, y: b.y2 },
    { x: b.x1, y: b.y1 },
  ];

  return distanceToPolyline(p, outline) <= threshold;
}

/** Um elemento inteiro cabe dentro da caixa de laço? */
export function isInsideBounds(el: DrawElement, box: Bounds) {
  return elementCorners(el).every(
    (corner) =>
      corner.x >= box.x1 &&
      corner.x <= box.x2 &&
      corner.y >= box.y1 &&
      corner.y <= box.y2
  );
}

// ------------------------------------------------------------------- alças

export const HANDLE_SIZE = 8;
export const ROTATION_OFFSET = 20;

export type HandleName = "nw" | "ne" | "se" | "sw" | "rotation";

export interface SelectionFrame {
  bounds: Bounds;
  angle: number;
  center: Point;
  handles: { name: HandleName; x: number; y: number }[];
}

/**
 * Moldura de seleção. Com um elemento só ela acompanha a rotação dele; com
 * vários, é a caixa alinhada aos eixos e sem alça de girar — girar um grupo
 * exige outro modelo de transformação, e sem ele a alça mentiria.
 */
export function selectionFrame(
  elements: DrawElement[],
  zoom: number
): SelectionFrame | null {
  if (!elements.length) return null;

  const single = elements.length === 1 ? elements[0] : null;
  const bounds = single ? elementBounds(single) : unionBounds(elements);
  if (!bounds) return null;

  const angle = single ? single.angle : 0;
  const center = boundsCenter(bounds);

  const corners: { name: HandleName; x: number; y: number }[] = [
    { name: "nw", x: bounds.x1, y: bounds.y1 },
    { name: "ne", x: bounds.x2, y: bounds.y1 },
    { name: "se", x: bounds.x2, y: bounds.y2 },
    { name: "sw", x: bounds.x1, y: bounds.y2 },
  ];

  if (single) {
    corners.push({
      name: "rotation",
      x: center.x,
      y: bounds.y1 - ROTATION_OFFSET / zoom,
    });
  }

  return {
    bounds,
    angle,
    center,
    handles: corners.map((handle) => {
      const rotated = rotatePoint(handle, center, angle);
      return { name: handle.name, x: rotated.x, y: rotated.y };
    }),
  };
}

export function handleAt(
  frame: SelectionFrame,
  scenePoint: Point,
  zoom: number
): HandleName | null {
  const radius = (HANDLE_SIZE + 4) / zoom;

  for (const handle of frame.handles) {
    if (Math.hypot(scenePoint.x - handle.x, scenePoint.y - handle.y) <= radius) {
      return handle.name;
    }
  }

  return null;
}

// ------------------------------------------------------------------ resize

const OPPOSITE: Record<Exclude<HandleName, "rotation">, Exclude<HandleName, "rotation">> =
  { nw: "se", ne: "sw", se: "nw", sw: "ne" };

const cornerOf = (b: Bounds, name: Exclude<HandleName, "rotation">): Point => ({
  x: name === "nw" || name === "sw" ? b.x1 : b.x2,
  y: name === "nw" || name === "ne" ? b.y1 : b.y2,
});

/**
 * Redimensiona um elemento arrastando uma alça de canto.
 *
 * O canto oposto fica parado — inclusive quando o elemento está girado, e é
 * daí que vem a dança de ida e volta entre o mundo e o referencial local.
 */
export function resizeElement(
  el: DrawElement,
  handle: Exclude<HandleName, "rotation">,
  pointer: Point,
  keepRatio: boolean,
  minSize: number
) {
  const original = elementBounds(el);
  const center = boundsCenter(original);
  const local = rotatePoint(pointer, center, -el.angle);
  const anchor = cornerOf(original, OPPOSITE[handle]);

  let width = Math.abs(local.x - anchor.x);
  let height = Math.abs(local.y - anchor.y);

  if (keepRatio && original.x2 - original.x1 > 0 && original.y2 - original.y1 > 0) {
    const ratio = (original.y2 - original.y1) / (original.x2 - original.x1);
    if (width * ratio > height) height = width * ratio;
    else width = height / ratio;
  }

  width = Math.max(width, minSize);
  height = Math.max(height, minSize);

  const signX = local.x < anchor.x ? -1 : 1;
  const signY = local.y < anchor.y ? -1 : 1;

  const next: Bounds = {
    x1: signX > 0 ? anchor.x : anchor.x - width,
    y1: signY > 0 ? anchor.y : anchor.y - height,
    x2: signX > 0 ? anchor.x + width : anchor.x,
    y2: signY > 0 ? anchor.y + height : anchor.y,
  };

  // o centro andou no referencial local; volta ao mundo para a âncora ficar
  // exatamente onde estava antes do arrasto
  const nextCenter = rotatePoint(boundsCenter(next), center, el.angle);

  const scaleX =
    original.x2 - original.x1 === 0 ? 1 : width / (original.x2 - original.x1);
  const scaleY =
    original.y2 - original.y1 === 0 ? 1 : height / (original.y2 - original.y1);

  if (hasPoints(el)) {
    for (const point of el.points) {
      point.x *= scaleX;
      point.y *= scaleY;
    }
  }

  if (isText(el)) {
    // texto não estica: o corpo da letra cresce junto com a caixa
    el.fontSize = Math.max(8, el.fontSize * scaleY);
  }

  el.width = width;
  el.height = height;
  el.x = nextCenter.x - width / 2;
  el.y = nextCenter.y - height / 2;

  touch(el);
}

/** Ângulo do ponteiro em relação ao centro, com o zero apontando para cima. */
export function rotationFromPointer(center: Point, pointer: Point) {
  return Math.atan2(pointer.y - center.y, pointer.x - center.x) + Math.PI / 2;
}

export function moveElement(el: DrawElement, dx: number, dy: number) {
  el.x += dx;
  el.y += dy;
}

export function duplicateElement(el: DrawElement, offset = 12): DrawElement {
  const copy = cloneElement(el);
  copy.id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  copy.x += offset;
  copy.y += offset;
  return copy;
}

/**
 * Reescreve o percurso em cotovelos: entre dois pontos quaisquer entra um
 * vértice a 90°, no eixo em que a distância é maior — é por aí que o "L" sai
 * na direção natural do gesto.
 */
export function elbowPoints(points: Point[]): Point[] {
  if (points.length < 2) return points;

  const route: Point[] = [points[0]];

  for (let i = 1; i < points.length; i++) {
    const from = route[route.length - 1];
    const to = points[i];
    const dx = to.x - from.x;
    const dy = to.y - from.y;

    if (Math.abs(dx) >= 1 && Math.abs(dy) >= 1) {
      route.push(
        Math.abs(dx) >= Math.abs(dy)
          ? { x: to.x, y: from.y }
          : { x: from.x, y: to.y }
      );
    }

    route.push(to);
  }

  return route;
}

/** Mantém o gesto preso ao eixo mais próximo (Shift em linhas e setas). */
export function snapToAxis(from: Point, to: Point): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const angle = Math.atan2(dy, dx);
  const step = Math.PI / 12; // de 15 em 15 graus
  const snapped = Math.round(angle / step) * step;
  const distance = Math.hypot(dx, dy);

  return {
    x: from.x + Math.cos(snapped) * distance,
    y: from.y + Math.sin(snapped) * distance,
  };
}
