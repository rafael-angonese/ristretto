/**
 * O motor do Draw: canvas, ponteiro, teclado e histórico.
 *
 * É deliberadamente livre de React e de `chrome.*`. Os dois lugares que o
 * usam são bem diferentes — um content script injetado na página dos outros e
 * uma janela da própria extensão — e o que eles têm em comum é exatamente
 * isto: um canvas, uma camada HTML para o editor de texto, e eventos.
 *
 * Quem guarda a cena, traduz as etiquetas ou decide onde o canvas mora é a
 * camada de cima (`board.ts`).
 */
import { RoughCanvas } from "roughjs/bin/canvas";
import {
  cloneElement,
  createElement,
  DEFAULT_STYLE,
  touch,
} from "./options";
import {
  boundsCenter,
  duplicateElement,
  elementBounds,
  handleAt,
  hitTest,
  isInsideBounds,
  moveElement,
  normalizePoints,
  resizeElement,
  rotationFromPointer,
  selectionFrame,
  snapToAxis,
  unionBounds,
  type Bounds,
  type HandleName,
} from "./geometry";
import {
  fontString,
  invalidateShape,
  measureText,
  renderScene,
  clearShapeCache,
} from "./render";
import { FONT_STACKS, LINE_HEIGHT } from "./options";
import {
  hasPoints,
  isLinear,
  isText,
  type DrawElement,
  type DrawStyle,
  type DrawTool,
  type ElementType,
  type LinearElement,
  type Point,
  type TextElement,
  type Viewport,
} from "./types";

export interface EngineState {
  tool: DrawTool;
  style: DrawStyle;
  selectedIds: string[];
  /** Tipos selecionados — o painel usa para decidir o que mostrar. */
  selectedTypes: ElementType[];
  canUndo: boolean;
  canRedo: boolean;
  zoom: number;
  isEmpty: boolean;
  isEditingText: boolean;
  /** Falso quando o canvas deixa o clique passar para a página de baixo. */
  interactive: boolean;
}

export interface EngineOptions {
  canvas: HTMLCanvasElement;
  /** Camada HTML acima do canvas, onde nasce o editor de texto. */
  layer: HTMLElement;
  /**
   * `page`: a cena vive em coordenadas do documento e acompanha a rolagem.
   * `board`: lousa própria, com pan e zoom livres.
   */
  mode: "page" | "board";
  onState?: (state: EngineState) => void;
  onSceneChange?: (elements: DrawElement[]) => void;
  /** Esc sem nada selecionado — o overlay usa para sair. */
  onEscape?: () => void;
}

const HISTORY_LIMIT = 80;
const MIN_SIZE = 8;
const HIT_SLOP = 10;
const DRAG_THRESHOLD = 3;

type Gesture =
  | { kind: "none" }
  | { kind: "creating"; el: DrawElement; origin: Point }
  | { kind: "moving"; origin: Point; last: Point; moved: boolean }
  | { kind: "resizing"; handle: Exclude<HandleName, "rotation">; el: DrawElement }
  | { kind: "rotating"; el: DrawElement; center: Point; offset: number }
  | { kind: "marquee"; origin: Point; box: Bounds }
  | { kind: "erasing"; last: Point }
  | { kind: "panning"; origin: Point; scroll: Point };

export class DrawEngine {
  private canvas: HTMLCanvasElement;
  private layer: HTMLElement;
  private rough: RoughCanvas;
  private mode: "page" | "board";

  private elements: DrawElement[] = [];
  private past: DrawElement[][] = [];
  private future: DrawElement[][] = [];

  private tool: DrawTool = "selection";
  private style: DrawStyle = { ...DEFAULT_STYLE };
  private selected = new Set<string>();
  private erasing = new Set<string>();
  private gesture: Gesture = { kind: "none" };
  private editingId: string | null = null;
  private editor: HTMLTextAreaElement | null = null;
  /** Texto recém-criado: desistir dele não deve virar um passo no histórico. */
  private editingIsNew = false;
  private editingOriginal = "";
  /**
   * Linha/seta em construção por cliques. O último ponto segue o cursor até
   * o próximo clique — é o que permite percursos de três pontos ou mais, sem
   * os quais "curva" e "cotovelo" não teriam o que curvar.
   */
  private pending: LinearElement | null = null;
  private spaceHeld = false;
  private frameRequested = false;
  private interactive = true;
  /** Minimizado: nada na tela, nada de teclado — mas a cena continua viva. */
  private suspended = false;

  private viewport: Viewport = { scrollX: 0, scrollY: 0, zoom: 1 };

  private onState?: (state: EngineState) => void;
  private onSceneChange?: (elements: DrawElement[]) => void;
  private onEscape?: () => void;

  private resizeObserver: ResizeObserver | null = null;

  constructor(options: EngineOptions) {
    this.canvas = options.canvas;
    this.layer = options.layer;
    this.mode = options.mode;
    this.onState = options.onState;
    this.onSceneChange = options.onSceneChange;
    this.onEscape = options.onEscape;
    this.rough = new RoughCanvas(this.canvas);

    this.canvas.addEventListener("pointerdown", this.handlePointerDown);
    this.canvas.addEventListener("pointermove", this.handlePointerMove);
    this.canvas.addEventListener("pointerup", this.handlePointerUp);
    this.canvas.addEventListener("pointercancel", this.handlePointerUp);
    this.canvas.addEventListener("dblclick", this.handleDoubleClick);
    this.canvas.addEventListener("wheel", this.handleWheel, { passive: false });
    this.canvas.addEventListener("contextmenu", this.handleContextMenu);

    // o teclado é escutado no documento: o canvas não recebe foco, e exigir
    // um clique antes de Ctrl+Z seria estranho
    document.addEventListener("keydown", this.handleKeyDown, true);
    document.addEventListener("keyup", this.handleKeyUp, true);

    if (this.mode === "page") {
      window.addEventListener("scroll", this.syncPageScroll, { passive: true });
    }

    window.addEventListener("resize", this.resize);

    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.resize());
      this.resizeObserver.observe(this.canvas.parentElement ?? this.canvas);
    }

    this.syncPageScroll();
    this.resize();
  }

  // ------------------------------------------------------------- estado

  getState(): EngineState {
    const selectedElements = this.selectedElements();

    return {
      tool: this.tool,
      style: this.style,
      selectedIds: [...this.selected],
      selectedTypes: [
        ...new Set(selectedElements.map((el) => el.type as ElementType)),
      ],
      canUndo: this.past.length > 0,
      canRedo: this.future.length > 0,
      zoom: this.viewport.zoom,
      isEmpty: this.elements.length === 0,
      isEditingText: this.editingId !== null,
      interactive: this.interactive,
    };
  }

  private emit() {
    this.onState?.(this.getState());
  }

  private emitScene() {
    this.onSceneChange?.(this.elements);
  }

  getElements() {
    return this.elements;
  }

  loadElements(elements: DrawElement[]) {
    this.elements = elements.map(cloneElement);
    this.selected.clear();
    clearShapeCache();
    this.render();
    this.emit();
  }

  setTool(tool: DrawTool) {
    this.commitText();
    this.finishPolyline();

    // escolher uma ferramenta é dizer "quero desenhar": se o canvas estava
    // deixando o clique passar, ele volta a receber
    if (!this.interactive) this.setInteractive(true);

    this.tool = tool;

    if (tool !== "selection") this.selected.clear();

    this.canvas.style.cursor = this.cursorFor(tool);
    this.render();
    this.emit();
  }

  /**
   * Muda o estilo. Com algo selecionado, aplica no que está selecionado — é
   * o comportamento que a pessoa espera ao clicar numa cor com a figura
   * marcada; sem seleção, fica valendo para a próxima figura.
   */
  setStyle(patch: Partial<DrawStyle>) {
    this.style = { ...this.style, ...patch };

    const targets = this.selectedElements();

    if (targets.length) {
      this.record();

      for (const el of targets) {
        Object.assign(el, patch);

        if (isText(el) && (patch.fontSize || patch.fontFamily)) {
          this.remeasureText(el);
        }

        touch(el);
        invalidateShape(el.id);
      }

      this.emitScene();
    }

    if (this.editor && this.editingId) {
      const element = this.byId(this.editingId);
      if (element && isText(element)) this.styleEditor(element);
    }

    this.render();
    this.emit();
  }

  // ------------------------------------------------------------ histórico

  private snapshot() {
    return this.elements.map(cloneElement);
  }

  private record() {
    this.past.push(this.snapshot());
    if (this.past.length > HISTORY_LIMIT) this.past.shift();
    this.future.length = 0;
  }

  undo() {
    const previous = this.past.pop();
    if (!previous) return;

    this.future.push(this.snapshot());
    this.elements = previous;
    this.pruneSelection();
    clearShapeCache();
    this.render();
    this.emit();
    this.emitScene();
  }

  redo() {
    const next = this.future.pop();
    if (!next) return;

    this.past.push(this.snapshot());
    this.elements = next;
    this.pruneSelection();
    clearShapeCache();
    this.render();
    this.emit();
    this.emitScene();
  }

  private pruneSelection() {
    const ids = new Set(this.elements.map((el) => el.id));
    for (const id of [...this.selected]) if (!ids.has(id)) this.selected.delete(id);
  }

  // -------------------------------------------------------------- ações

  selectAll() {
    this.selected = new Set(this.elements.map((el) => el.id));
    this.setToolSilently("selection");
    this.render();
    this.emit();
  }

  private setToolSilently(tool: DrawTool) {
    this.tool = tool;
    this.canvas.style.cursor = this.cursorFor(tool);
  }

  deleteSelected() {
    if (!this.selected.size) return;

    this.record();
    this.elements = this.elements.filter((el) => !this.selected.has(el.id));
    this.selected.clear();
    this.render();
    this.emit();
    this.emitScene();
  }

  duplicateSelected() {
    const targets = this.selectedElements();
    if (!targets.length) return;

    this.record();
    const copies = targets.map((el) => duplicateElement(el));
    this.elements.push(...copies);
    this.selected = new Set(copies.map((el) => el.id));
    this.render();
    this.emit();
    this.emitScene();
  }

  /** Reordena a pilha: `front`/`back` vão até a ponta, `up`/`down` um passo. */
  changeOrder(direction: "front" | "back" | "up" | "down") {
    const targets = this.selectedElements();
    if (!targets.length) return;

    this.record();
    const ids = new Set(targets.map((el) => el.id));
    const rest = this.elements.filter((el) => !ids.has(el.id));

    if (direction === "front") {
      this.elements = [...rest, ...targets];
    } else if (direction === "back") {
      this.elements = [...targets, ...rest];
    } else {
      const step = direction === "up" ? 1 : -1;
      const next = [...this.elements];

      const indexes = next
        .map((el, index) => ({ el, index }))
        .filter(({ el }) => ids.has(el.id))
        .map(({ index }) => index);

      if (step === 1) indexes.reverse();

      for (const index of indexes) {
        const target = index + step;
        if (target < 0 || target >= next.length) continue;
        [next[index], next[target]] = [next[target], next[index]];
      }

      this.elements = next;
    }

    this.render();
    this.emitScene();
  }

  clear() {
    if (!this.elements.length) return;

    this.record();
    this.elements = [];
    this.selected.clear();
    clearShapeCache();
    this.render();
    this.emit();
    this.emitScene();
  }

  setZoom(zoom: number, anchor?: Point) {
    if (this.mode === "page") return;

    const next = Math.max(0.1, Math.min(10, zoom));
    const point = anchor ?? {
      x: this.canvas.clientWidth / 2,
      y: this.canvas.clientHeight / 2,
    };

    // mantém sob o cursor o mesmo ponto da cena antes e depois do zoom
    const before = this.toScene(point.x, point.y);
    this.viewport.zoom = next;
    const after = this.toScene(point.x, point.y);

    this.viewport.scrollX += before.x - after.x;
    this.viewport.scrollY += before.y - after.y;

    this.render();
    this.emit();
  }

  resetView() {
    if (this.mode === "page") return;

    const bounds = unionBounds(this.elements);
    this.viewport.zoom = 1;

    if (!bounds) {
      this.viewport.scrollX = 0;
      this.viewport.scrollY = 0;
    } else {
      this.viewport.scrollX =
        boundsCenter(bounds).x - this.canvas.clientWidth / 2;
      this.viewport.scrollY =
        boundsCenter(bounds).y - this.canvas.clientHeight / 2;
    }

    this.render();
    this.emit();
  }

  /** Enquadra tudo o que está desenhado, com uma folga nas bordas. */
  zoomToFit() {
    if (this.mode === "page") return;

    const bounds = unionBounds(this.elements);
    if (!bounds) return this.resetView();

    const padding = 80;
    const width = Math.max(bounds.x2 - bounds.x1, 1);
    const height = Math.max(bounds.y2 - bounds.y1, 1);

    const zoom = Math.max(
      0.1,
      Math.min(
        2,
        Math.min(
          (this.canvas.clientWidth - padding) / width,
          (this.canvas.clientHeight - padding) / height
        )
      )
    );

    const center = boundsCenter(bounds);
    this.viewport.zoom = zoom;
    this.viewport.scrollX = center.x - this.canvas.clientWidth / 2 / zoom;
    this.viewport.scrollY = center.y - this.canvas.clientHeight / 2 / zoom;

    this.render();
    this.emit();
  }

  setInteractive(interactive: boolean) {
    this.interactive = interactive;
    this.canvas.style.pointerEvents = interactive ? "auto" : "none";
    this.layer.style.pointerEvents = "none";
    this.emit();
  }

  /**
   * Suspende o motor sem destruí-lo — é o que sustenta o "minimizar" do dock.
   *
   * Além de parar de desenhar, solta o teclado: um overlay escondido que
   * continuasse engolindo Esc e Ctrl+Z assombraria a página.
   */
  setSuspended(suspended: boolean) {
    if (this.suspended === suspended) return;

    this.suspended = suspended;

    if (suspended) {
      this.commitText();
      this.finishPolyline();
      this.gesture = { kind: "none" };
      this.erasing.clear();
    }
  }

  // ---------------------------------------------------------- coordenadas

  private toScene(clientX: number, clientY: number): Point {
    const rect = this.canvas.getBoundingClientRect();

    return {
      x: (clientX - rect.left) / this.viewport.zoom + this.viewport.scrollX,
      y: (clientY - rect.top) / this.viewport.zoom + this.viewport.scrollY,
    };
  }

  private eventPoint(event: PointerEvent | MouseEvent): Point {
    return this.toScene(event.clientX, event.clientY);
  }

  /** Posição na tela (px do canvas) de um ponto da cena. */
  private toScreen(point: Point): Point {
    return {
      x: (point.x - this.viewport.scrollX) * this.viewport.zoom,
      y: (point.y - this.viewport.scrollY) * this.viewport.zoom,
    };
  }

  private syncPageScroll = () => {
    if (this.mode !== "page") return;

    this.viewport.scrollX = window.scrollX;
    this.viewport.scrollY = window.scrollY;

    if (this.editingId) this.positionEditor();

    this.render();
  };

  resize = () => {
    const ratio = window.devicePixelRatio || 1;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;

    if (!width || !height) return;

    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);

    this.render();
  };

  // --------------------------------------------------------------- render

  render() {
    if (this.suspended || this.frameRequested) return;

    this.frameRequested = true;

    requestAnimationFrame(() => {
      this.frameRequested = false;
      this.paint();
    });
  }

  private paint() {
    const visible = this.editingId
      ? this.elements.filter((el) => el.id !== this.editingId)
      : this.elements;

    renderScene(this.canvas, this.rough, visible, this.viewport, {
      erasing: this.erasing,
      marquee: this.gesture.kind === "marquee" ? this.gesture.box : null,
      frame:
        this.tool === "selection" && !this.editingId
          ? selectionFrame(this.selectedElements(), this.viewport.zoom)
          : null,
      selected: this.selected,
    });
  }

  // -------------------------------------------------------------- ponteiro

  private byId(id: string) {
    return this.elements.find((el) => el.id === id) ?? null;
  }

  private selectedElements() {
    return this.elements.filter((el) => this.selected.has(el.id));
  }

  private elementAt(point: Point): DrawElement | null {
    const threshold = HIT_SLOP / this.viewport.zoom;

    for (let i = this.elements.length - 1; i >= 0; i--) {
      if (hitTest(this.elements[i], point, threshold)) return this.elements[i];
    }

    return null;
  }

  private cursorFor(tool: DrawTool) {
    if (tool === "selection") return "default";
    if (tool === "text") return "text";
    if (tool === "eraser") return "cell";
    return "crosshair";
  }

  private handleContextMenu = (event: MouseEvent) => {
    // o botão direito não desenha; deixar o menu da página aparecer confunde
    // mais do que ajuda enquanto o modo desenho está ligado
    event.preventDefault();
  };

  private handlePointerDown = (event: PointerEvent) => {
    if (event.button === 2) return;

    // alguns ponteiros (caneta que sai da tela, eventos sintéticos) recusam a
    // captura; perder o arrasto é melhor que abortar o gesto inteiro
    try {
      this.canvas.setPointerCapture(event.pointerId);
    } catch {
      /* segue sem captura */
    }

    this.commitText();

    const point = this.eventPoint(event);
    const panning =
      event.button === 1 || (this.spaceHeld && this.mode === "board");

    if (panning) {
      this.gesture = {
        kind: "panning",
        origin: { x: event.clientX, y: event.clientY },
        scroll: { x: this.viewport.scrollX, y: this.viewport.scrollY },
      };
      return;
    }

    if (this.pending) {
      this.extendPolyline(point);
      return;
    }

    if (this.tool === "eraser") {
      this.gesture = { kind: "erasing", last: point };
      this.eraseAt(point, point);
      return;
    }

    if (this.tool === "selection") {
      this.startSelectionGesture(event, point);
      return;
    }

    if (this.tool === "text") {
      this.createTextAt(point);
      return;
    }

    this.startCreating(point, event);
  };

  private startSelectionGesture(event: PointerEvent, point: Point) {
    const frame = selectionFrame(this.selectedElements(), this.viewport.zoom);

    if (frame) {
      const handle = handleAt(frame, point, this.viewport.zoom);

      if (handle === "rotation") {
        const el = this.selectedElements()[0];
        this.record();
        this.gesture = {
          kind: "rotating",
          el,
          center: frame.center,
          offset: rotationFromPointer(frame.center, point) - el.angle,
        };
        return;
      }

      if (handle) {
        const targets = this.selectedElements();

        if (targets.length === 1) {
          this.record();
          this.gesture = { kind: "resizing", handle, el: targets[0] };
          return;
        }
      }
    }

    const hit = this.elementAt(point);

    if (hit) {
      if (event.shiftKey) {
        if (this.selected.has(hit.id)) this.selected.delete(hit.id);
        else this.selected.add(hit.id);
      } else if (!this.selected.has(hit.id)) {
        this.selected = new Set([hit.id]);
      }

      this.record();
      this.gesture = { kind: "moving", origin: point, last: point, moved: false };
      this.render();
      this.emit();
      return;
    }

    if (!event.shiftKey) this.selected.clear();

    this.gesture = {
      kind: "marquee",
      origin: point,
      box: { x1: point.x, y1: point.y, x2: point.x, y2: point.y },
    };

    this.render();
    this.emit();
  }

  private startCreating(point: Point, event: PointerEvent) {
    const type = this.tool as ElementType;
    const el = createElement(type, point.x, point.y, this.style);

    if (el.type === "freedraw") {
      el.pressures = [event.pressure || 0.5];
    }

    this.record();
    this.elements.push(el);
    this.selected.clear();
    this.gesture = { kind: "creating", el, origin: point };
    this.render();
    this.emit();
  }

  private handlePointerMove = (event: PointerEvent) => {
    const gesture = this.gesture;

    if (gesture.kind === "none") {
      if (this.pending) {
        this.trackPolyline(this.eventPoint(event));
        return;
      }

      this.updateHoverCursor(event);
      return;
    }

    const point = this.eventPoint(event);

    switch (gesture.kind) {
      case "panning": {
        this.viewport.scrollX =
          gesture.scroll.x -
          (event.clientX - gesture.origin.x) / this.viewport.zoom;
        this.viewport.scrollY =
          gesture.scroll.y -
          (event.clientY - gesture.origin.y) / this.viewport.zoom;
        this.render();
        return;
      }

      case "erasing": {
        this.eraseAt(gesture.last, point);
        this.gesture = { kind: "erasing", last: point };
        this.render();
        return;
      }

      case "creating": {
        this.updateCreating(gesture.el, gesture.origin, point, event);
        this.render();
        return;
      }

      case "moving": {
        const dx = point.x - gesture.last.x;
        const dy = point.y - gesture.last.y;

        for (const el of this.selectedElements()) moveElement(el, dx, dy);

        this.gesture = {
          kind: "moving",
          origin: gesture.origin,
          last: point,
          moved:
            gesture.moved ||
            Math.hypot(point.x - gesture.origin.x, point.y - gesture.origin.y) >
              DRAG_THRESHOLD / this.viewport.zoom,
        };

        this.render();
        return;
      }

      case "resizing": {
        resizeElement(
          gesture.el,
          gesture.handle,
          point,
          event.shiftKey,
          MIN_SIZE
        );
        invalidateShape(gesture.el.id);
        this.render();
        return;
      }

      case "rotating": {
        const angle = rotationFromPointer(gesture.center, point) - gesture.offset;
        // Shift trava de 15 em 15 graus
        gesture.el.angle = event.shiftKey
          ? Math.round(angle / (Math.PI / 12)) * (Math.PI / 12)
          : angle;
        touch(gesture.el);
        this.render();
        return;
      }

      case "marquee": {
        this.gesture = {
          kind: "marquee",
          origin: gesture.origin,
          box: {
            x1: Math.min(gesture.origin.x, point.x),
            y1: Math.min(gesture.origin.y, point.y),
            x2: Math.max(gesture.origin.x, point.x),
            y2: Math.max(gesture.origin.y, point.y),
          },
        };
        this.render();
        return;
      }
    }
  };

  private updateHoverCursor(event: PointerEvent) {
    if (this.tool !== "selection") return;

    const point = this.eventPoint(event);
    const frame = selectionFrame(this.selectedElements(), this.viewport.zoom);
    const handle = frame ? handleAt(frame, point, this.viewport.zoom) : null;

    if (handle === "rotation") {
      this.canvas.style.cursor = "grab";
      return;
    }

    if (handle) {
      this.canvas.style.cursor =
        handle === "nw" || handle === "se" ? "nwse-resize" : "nesw-resize";
      return;
    }

    this.canvas.style.cursor = this.elementAt(point) ? "move" : "default";
  }

  private updateCreating(
    el: DrawElement,
    origin: Point,
    point: Point,
    event: PointerEvent
  ) {
    if (el.type === "freedraw") {
      // os eventos coalescidos dão um traço bem mais fiel em telas rápidas,
      // mas nem todo ponteiro os entrega — aí vale o evento solto
      const coalesced =
        typeof event.getCoalescedEvents === "function"
          ? event.getCoalescedEvents()
          : [];
      const events = coalesced.length ? coalesced : [event];

      for (const sample of events) {
        const samplePoint = this.eventPoint(sample);
        el.points.push({
          x: samplePoint.x - el.x,
          y: samplePoint.y - el.y,
        });
        el.pressures.push(sample.pressure || 0.5);
      }

      normalizePoints(el);
      touch(el);
      return;
    }

    if (hasPoints(el)) {
      const end = event.shiftKey ? snapToAxis(origin, point) : point;
      el.points = [
        { x: 0, y: 0 },
        { x: end.x - el.x, y: end.y - el.y },
      ];
      normalizePoints(el);
      touch(el);
      invalidateShape(el.id);
      return;
    }

    let width = point.x - origin.x;
    let height = point.y - origin.y;

    if (event.shiftKey) {
      const size = Math.max(Math.abs(width), Math.abs(height));
      width = Math.sign(width || 1) * size;
      height = Math.sign(height || 1) * size;
    }

    el.x = Math.min(origin.x, origin.x + width);
    el.y = Math.min(origin.y, origin.y + height);
    el.width = Math.abs(width);
    el.height = Math.abs(height);
    touch(el);
    invalidateShape(el.id);
  }

  private handlePointerUp = (event: PointerEvent) => {
    const gesture = this.gesture;
    this.gesture = { kind: "none" };

    try {
      if (this.canvas.hasPointerCapture(event.pointerId)) {
        this.canvas.releasePointerCapture(event.pointerId);
      }
    } catch {
      /* já solto */
    }

    switch (gesture.kind) {
      case "creating": {
        const el = gesture.el;
        const tiny =
          !hasPoints(el) && el.width < 2 && el.height < 2;
        const stub = hasPoints(el) && el.width < 2 && el.height < 2;

        if (stub && isLinear(el)) {
          // clique sem arrasto: em vez de descartar, começa um percurso de
          // vários pontos — o próximo clique fixa o segmento
          this.startPolyline(el);
          break;
        }

        if (tiny || stub) {
          // clique seco com a ferramenta de forma: nada a criar
          this.elements = this.elements.filter((item) => item.id !== el.id);
          this.past.pop();
        } else {
          this.selected = new Set([el.id]);
          this.setToolSilently("selection");
          this.emitScene();
        }
        break;
      }

      case "erasing": {
        if (this.erasing.size) {
          this.record();
          this.elements = this.elements.filter((el) => !this.erasing.has(el.id));
          this.erasing.clear();
          this.emitScene();
        }
        break;
      }

      case "marquee": {
        const box = gesture.box;
        const hits = this.elements.filter((el) => isInsideBounds(el, box));
        for (const el of hits) this.selected.add(el.id);
        break;
      }

      case "moving": {
        if (!gesture.moved) this.past.pop();
        else this.emitScene();
        break;
      }

      case "resizing":
      case "rotating": {
        const el = gesture.el;
        if (hasPoints(el)) normalizePoints(el);
        // a caixa do texto vem da medida da fonte, não do arrasto: sem isto
        // o alinhamento à direita passaria a mirar numa borda inexistente
        if (isText(el)) this.remeasureText(el);
        this.emitScene();
        break;
      }
    }

    this.render();
    this.emit();
  };

  private eraseAt(from: Point, to: Point) {
    const threshold = HIT_SLOP / this.viewport.zoom;
    // amostra ao longo do movimento: num arrasto rápido o ponteiro pula
    // elementos inteiros entre dois eventos
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 8));

    for (let step = 0; step <= steps; step++) {
      const point = {
        x: from.x + ((to.x - from.x) * step) / steps,
        y: from.y + ((to.y - from.y) * step) / steps,
      };

      for (const el of this.elements) {
        if (this.erasing.has(el.id)) continue;
        if (hitTest(el, point, threshold)) this.erasing.add(el.id);
      }
    }
  }

  private handleDoubleClick = (event: MouseEvent) => {
    if (this.pending) {
      this.finishPolyline();
      return;
    }

    if (this.tool === "eraser") return;

    const point = this.eventPoint(event);
    const hit = this.elementAt(point);

    if (hit && isText(hit)) {
      this.editText(hit);
      return;
    }

    if (this.tool === "selection" && !hit) this.createTextAt(point);
  };

  private handleWheel = (event: WheelEvent) => {
    if (this.mode === "page") return; // rolar é da página

    if (event.ctrlKey || event.metaKey) {
      event.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const factor = Math.exp(-event.deltaY / 300);
      this.setZoom(this.viewport.zoom * factor, {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      });
      return;
    }

    event.preventDefault();
    this.viewport.scrollX += event.deltaX / this.viewport.zoom;
    this.viewport.scrollY += event.deltaY / this.viewport.zoom;
    if (this.editingId) this.positionEditor();
    this.render();
  };

  // ------------------------------------------------------------- percurso

  /** O último ponto é o "fantasma": ele persegue o cursor até o próximo clique. */
  private startPolyline(el: LinearElement) {
    el.points = [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ];
    this.pending = el;
    touch(el);
    this.render();
  }

  private trackPolyline(point: Point) {
    const el = this.pending;
    if (!el) return;

    el.points[el.points.length - 1] = {
      x: point.x - el.x,
      y: point.y - el.y,
    };

    normalizePoints(el);
    touch(el);
    invalidateShape(el.id);
    this.render();
  }

  private extendPolyline(point: Point) {
    const el = this.pending;
    if (!el) return;

    this.trackPolyline(point);
    // o novo fantasma nasce colado no ponto recém-fixado
    const last = el.points[el.points.length - 1];
    el.points.push({ ...last });
    touch(el);
  }

  /** Fecha o percurso: o ponto fantasma sai fora. */
  finishPolyline() {
    const el = this.pending;
    if (!el) return;

    this.pending = null;
    el.points.pop();
    normalizePoints(el);
    touch(el);
    invalidateShape(el.id);

    const tooSmall = el.points.length < 2 || (el.width < 2 && el.height < 2);

    if (tooSmall) {
      this.elements = this.elements.filter((item) => item.id !== el.id);
      this.past.pop();
    } else {
      this.selected = new Set([el.id]);
      this.setToolSilently("selection");
      this.emitScene();
    }

    this.render();
    this.emit();
  }

  // --------------------------------------------------------------- texto

  private createTextAt(point: Point) {
    const el = createElement("text", point.x, point.y, this.style) as TextElement;
    el.height = el.fontSize * LINE_HEIGHT;

    this.record();
    this.elements.push(el);
    this.selected.clear();
    this.editingIsNew = true;
    this.editText(el, true);
  }

  /**
   * `recorded` evita o registro em dobro: quem cria o texto já tirou a foto
   * do antes. Editar um texto que já existe tira a sua.
   */
  private editText(el: TextElement, recorded = false) {
    if (!recorded) {
      this.record();
      this.editingIsNew = false;
    }

    this.editingOriginal = el.text;
    this.editingId = el.id;
    this.setToolSilently("selection");

    const editor = document.createElement("textarea");
    editor.className = "draw-text-editor";
    editor.value = el.text;
    editor.rows = 1;
    editor.spellcheck = false;
    editor.wrap = "off";

    editor.addEventListener("input", () => {
      this.autoSizeEditor();
    });

    editor.addEventListener("keydown", (event) => {
      event.stopPropagation();

      if (event.key === "Escape" || (event.key === "Enter" && (event.metaKey || event.ctrlKey))) {
        event.preventDefault();
        this.commitText();
      }
    });

    editor.addEventListener("blur", () => this.commitText());
    editor.addEventListener("pointerdown", (event) => event.stopPropagation());

    this.layer.appendChild(editor);
    this.layer.style.pointerEvents = "auto";
    this.editor = editor;

    this.styleEditor(el);
    this.autoSizeEditor();

    // o foco precisa esperar o elemento entrar na árvore
    requestAnimationFrame(() => {
      editor.focus();
      editor.setSelectionRange(editor.value.length, editor.value.length);
    });

    this.render();
    this.emit();
  }

  private styleEditor(el: TextElement) {
    const editor = this.editor;
    if (!editor) return;

    editor.style.font = fontString(el.fontSize * this.viewport.zoom, el.fontFamily);
    editor.style.fontFamily = FONT_STACKS[el.fontFamily];
    editor.style.lineHeight = String(LINE_HEIGHT);
    editor.style.color = el.strokeColor;
    editor.style.textAlign = el.textAlign;
    editor.style.opacity = String(el.opacity / 100);

    this.positionEditor();
  }

  private positionEditor() {
    const editor = this.editor;
    const el = this.editingId ? this.byId(this.editingId) : null;
    if (!editor || !el) return;

    const screen = this.toScreen({ x: el.x, y: el.y });
    editor.style.left = `${screen.x}px`;
    editor.style.top = `${screen.y}px`;
  }

  private autoSizeEditor() {
    const editor = this.editor;
    const el = this.editingId ? this.byId(this.editingId) : null;
    if (!editor || !el || !isText(el)) return;

    const size = measureText(editor.value || " ", el.fontSize, el.fontFamily);
    editor.style.width = `${(size.width + el.fontSize) * this.viewport.zoom}px`;
    editor.style.height = `${size.height * this.viewport.zoom}px`;
  }

  /** Fecha o editor e grava o texto. Vazio significa desistir do elemento. */
  commitText() {
    const editor = this.editor;
    const id = this.editingId;

    if (!editor || !id) return;

    const value = editor.value;
    this.editor = null;
    this.editingId = null;
    editor.remove();
    this.layer.style.pointerEvents = "none";

    const el = this.byId(id);
    if (!el || !isText(el)) return;

    const wasNew = this.editingIsNew;
    const original = this.editingOriginal;
    this.editingIsNew = false;

    if (!value.trim()) {
      this.elements = this.elements.filter((item) => item.id !== id);

      // texto que nasceu e morreu sem conteúdo não merece um passo no
      // histórico; apagar um texto que existia, sim
      if (wasNew) this.past.pop();
      else this.emitScene();

      this.render();
      this.emit();
      return;
    }

    if (!wasNew && value === original) {
      // abriu e fechou sem mudar nada
      this.past.pop();
      this.render();
      this.emit();
      return;
    }

    el.text = value;
    this.remeasureText(el);
    touch(el);

    this.selected = new Set([el.id]);
    this.render();
    this.emit();
    this.emitScene();
  }

  private remeasureText(el: TextElement) {
    const size = measureText(el.text || " ", el.fontSize, el.fontFamily);
    el.width = size.width;
    el.height = size.height;
  }

  // -------------------------------------------------------------- teclado

  private handleKeyDown = (event: KeyboardEvent) => {
    if (this.suspended || this.editingId) return;

    const target = event.target as HTMLElement | null;
    const typing =
      target &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable);

    if (typing) return;

    const mod = event.ctrlKey || event.metaKey;

    if (event.code === "Space") {
      this.spaceHeld = true;
      if (this.mode === "board") this.canvas.style.cursor = "grab";
      return;
    }

    if (mod && event.key.toLowerCase() === "z") {
      event.preventDefault();
      event.stopPropagation();
      if (event.shiftKey) this.redo();
      else this.undo();
      return;
    }

    if (mod && event.key.toLowerCase() === "y") {
      event.preventDefault();
      this.redo();
      return;
    }

    if (mod && event.key.toLowerCase() === "a") {
      event.preventDefault();
      event.stopPropagation();
      this.selectAll();
      return;
    }

    if (mod && event.key.toLowerCase() === "d") {
      event.preventDefault();
      event.stopPropagation();
      this.duplicateSelected();
      return;
    }

    if (mod) return;

    if (event.key === "Delete" || event.key === "Backspace") {
      if (!this.selected.size) return;
      event.preventDefault();
      event.stopPropagation();
      this.deleteSelected();
      return;
    }

    if (event.key === "Enter" && this.pending) {
      event.preventDefault();
      event.stopPropagation();
      this.finishPolyline();
      return;
    }

    if (event.key === "Escape") {
      event.stopPropagation();

      if (this.pending) {
        this.finishPolyline();
        return;
      }

      if (this.selected.size) {
        this.selected.clear();
        this.render();
        this.emit();
        return;
      }

      this.onEscape?.();
      return;
    }

    if (event.key.startsWith("Arrow") && this.selected.size) {
      event.preventDefault();
      const step = event.shiftKey ? 10 : 1;
      const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
      const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;

      this.record();
      for (const el of this.selectedElements()) moveElement(el, dx, dy);
      this.render();
      this.emitScene();
      return;
    }

    const shortcut = SHORTCUTS[event.key.toLowerCase()];

    if (shortcut) {
      event.preventDefault();
      event.stopPropagation();
      this.setTool(shortcut);
    }
  };

  private handleKeyUp = (event: KeyboardEvent) => {
    if (this.suspended) return;

    if (event.code === "Space") {
      this.spaceHeld = false;
      this.canvas.style.cursor = this.cursorFor(this.tool);
    }
  };

  // -------------------------------------------------------------- export

  /**
   * Redesenha a cena inteira num canvas à parte, enquadrada no conteúdo.
   * `background` pinta um fundo sólido — útil para PNG que vai parar num
   * chat, onde transparência vira xadrez.
   */
  exportCanvas(options: { background?: string; padding?: number } = {}) {
    const bounds = unionBounds(this.elements);
    if (!bounds) return null;

    const padding = options.padding ?? 24;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = bounds.x2 - bounds.x1 + padding * 2;
    const height = bounds.y2 - bounds.y1 + padding * 2;

    const canvas = document.createElement("canvas");
    canvas.width = Math.ceil(width * ratio);
    canvas.height = Math.ceil(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    if (options.background) {
      ctx.save();
      ctx.fillStyle = options.background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
    }

    renderScene(
      canvas,
      new RoughCanvas(canvas),
      this.elements,
      { scrollX: bounds.x1 - padding, scrollY: bounds.y1 - padding, zoom: 1 },
      // o fundo já foi pintado acima: limpar aqui o apagaria
      { skipClear: true }
    );

    return canvas;
  }

  /** Pinta a cena sobre uma imagem já existente (a captura da página). */
  renderOnto(canvas: HTMLCanvasElement, viewport: Viewport) {
    renderScene(canvas, new RoughCanvas(canvas), this.elements, viewport, {
      skipClear: true,
    });
  }

  getViewport(): Viewport {
    return { ...this.viewport };
  }

  destroy() {
    this.commitText();
    this.finishPolyline();

    this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
    this.canvas.removeEventListener("pointermove", this.handlePointerMove);
    this.canvas.removeEventListener("pointerup", this.handlePointerUp);
    this.canvas.removeEventListener("pointercancel", this.handlePointerUp);
    this.canvas.removeEventListener("dblclick", this.handleDoubleClick);
    this.canvas.removeEventListener("wheel", this.handleWheel);
    this.canvas.removeEventListener("contextmenu", this.handleContextMenu);

    document.removeEventListener("keydown", this.handleKeyDown, true);
    document.removeEventListener("keyup", this.handleKeyUp, true);
    window.removeEventListener("scroll", this.syncPageScroll);
    window.removeEventListener("resize", this.resize);

    this.resizeObserver?.disconnect();
    clearShapeCache();
  }
}

/** Atalhos de ferramenta — letra e número, como é de praxe numa lousa. */
const SHORTCUTS: Record<string, DrawTool> = {
  v: "selection",
  "1": "selection",
  r: "rectangle",
  "2": "rectangle",
  d: "diamond",
  "3": "diamond",
  o: "ellipse",
  "4": "ellipse",
  a: "arrow",
  "5": "arrow",
  l: "line",
  "6": "line",
  p: "freedraw",
  "7": "freedraw",
  t: "text",
  "8": "text",
  e: "eraser",
  "9": "eraser",
};
