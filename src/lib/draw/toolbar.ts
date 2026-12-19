/**
 * A barra e o painel de propriedades do Draw.
 *
 * DOM na mão, sem framework: o mesmo código monta a interface dentro de um
 * content script (onde React não entra) e dentro da janela da lousa. Os
 * controles são criados uma vez; `update()` só acende e apaga estados — que
 * é o que permite redesenhar a cada movimento do ponteiro sem custo.
 *
 * A organização é a convencional porque resolve bem o problema: ilha de
 * ferramentas no topo, propriedades à esquerda só quando fazem sentido,
 * ações de histórico no rodapé.
 */
import type { DrawEngine, EngineState } from "./engine";
import { icon } from "./icons";
import {
  ARROWHEADS,
  BACKGROUND_PALETTE,
  FILL_STYLES,
  FONT_SIZES,
  ROUGHNESS_LEVELS,
  STROKE_PALETTE,
  STROKE_STYLES,
  STROKE_WIDTHS,
  TRANSPARENT,
  sectionsFor,
} from "./options";
import {
  DRAW_TOOLS,
  type Arrowhead,
  type DrawStyle,
  type DrawTool,
  type ElementType,
  type FillStyle,
  type FontFamilyId,
  type StrokeStyle,
  type TextAlignment,
} from "./types";

export type Translate = (key: string) => string;

export interface ToolbarOptions {
  root: HTMLElement;
  engine: DrawEngine;
  mode: "page" | "board";
  t: Translate;
  /** Só no overlay: sair do modo desenho. */
  onExit?: () => void;
  /** Exporta a cena (no overlay, junto com a captura da página). */
  onExport?: () => void;
  onCopy?: () => void;
  onInteractiveChange?: (interactive: boolean) => void;
}

const TOOL_KEYS: Record<DrawTool, string> = {
  selection: "1",
  rectangle: "2",
  diamond: "3",
  ellipse: "4",
  arrow: "5",
  line: "6",
  freedraw: "7",
  text: "8",
  eraser: "9",
};

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

function button(options: {
  className: string;
  html?: string;
  text?: string;
  title: string;
  onClick: () => void;
}) {
  const node = element("button", options.className);
  node.type = "button";
  node.title = options.title;
  node.setAttribute("aria-label", options.title);

  if (options.html) node.innerHTML = options.html;
  if (options.text) node.textContent = options.text;

  node.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    options.onClick();
  });

  // o mousedown não pode chegar ao canvas nem à página embaixo
  node.addEventListener("pointerdown", (event) => event.stopPropagation());

  return node;
}

interface Section {
  node: HTMLElement;
  update: (state: EngineState, style: DrawStyle) => void;
  /** Nome em `sectionsFor` — define quando a seção aparece. */
  key: keyof ReturnType<typeof sectionsFor> | "layers" | "actions";
}

export class DrawToolbar {
  private engine: DrawEngine;
  private t: Translate;
  private mode: "page" | "board";

  private toolButtons = new Map<DrawTool, HTMLButtonElement>();
  private sections: Section[] = [];
  private panel: HTMLElement;
  private hint: HTMLElement | null = null;

  private undoButton!: HTMLButtonElement;
  private redoButton!: HTMLButtonElement;
  private clearButton!: HTMLButtonElement;
  private zoomLabel: HTMLButtonElement | null = null;
  private passthroughButton: HTMLButtonElement | null = null;

  private onInteractiveChange?: (interactive: boolean) => void;

  constructor(options: ToolbarOptions) {
    this.engine = options.engine;
    this.t = options.t;
    this.mode = options.mode;
    this.onInteractiveChange = options.onInteractiveChange;

    options.root.appendChild(this.buildToolbar());

    this.panel = this.buildPanel();
    options.root.appendChild(this.panel);

    options.root.appendChild(this.buildFooter());

    const corner = this.buildCorner(options);
    if (corner) options.root.appendChild(corner);

    if (this.mode === "page") {
      this.hint = element("div", "draw-hint");
      this.hint.textContent = this.t("draw.hint");
      options.root.appendChild(this.hint);
    }

    this.update(this.engine.getState());
  }

  // ------------------------------------------------------------ ferramentas

  private buildToolbar() {
    const island = element("div", "draw-island draw-toolbar");

    DRAW_TOOLS.forEach((tool, index) => {
      // a borracha fica depois de um respiro, longe das ferramentas de criar
      if (index === 1 || tool === "eraser") {
        island.appendChild(element("div", "draw-divider"));
      }

      const node = button({
        className: "draw-btn",
        html: `${icon(tool)}<span class="draw-key">${TOOL_KEYS[tool]}</span>`,
        title: `${this.t(`draw.tool.${tool}`)} (${TOOL_KEYS[tool]})`,
        onClick: () => this.engine.setTool(tool),
      });

      this.toolButtons.set(tool, node);
      island.appendChild(node);
    });

    return island;
  }

  // --------------------------------------------------------------- painel

  private buildPanel() {
    const panel = element("div", "draw-island draw-panel");

    this.sections = [
      this.colorSection("stroke", "draw.section.stroke", STROKE_PALETTE, "strokeColor"),
      this.colorSection(
        "background",
        "draw.section.background",
        BACKGROUND_PALETTE,
        "backgroundColor"
      ),
      this.optionSection<FillStyle>(
        "fillStyle",
        "draw.section.fill",
        FILL_STYLES.map((value) => ({
          value,
          html: icon(
            value === "hachure"
              ? "fillHachure"
              : value === "cross-hatch"
              ? "fillCrossHatch"
              : "fillSolid"
          ),
          title: this.t(
            `draw.fill.${value === "cross-hatch" ? "crossHatch" : value}`
          ),
        })),
        "fillStyle"
      ),
      this.optionSection<number>(
        "strokeWidth",
        "draw.section.strokeWidth",
        STROKE_WIDTHS.map((value, index) => ({
          value,
          html: icon(["widthThin", "widthBold", "widthExtra"][index]),
          title: this.t(
            `draw.width.${["thin", "bold", "extraBold"][index]}`
          ),
        })),
        "strokeWidth"
      ),
      this.optionSection<StrokeStyle>(
        "strokeStyle",
        "draw.section.strokeStyle",
        STROKE_STYLES.map((value) => ({
          value,
          html: icon(
            value === "solid"
              ? "strokeSolid"
              : value === "dashed"
              ? "strokeDashed"
              : "strokeDotted"
          ),
          title: this.t(`draw.strokeStyle.${value}`),
        })),
        "strokeStyle"
      ),
      this.optionSection<number>(
        "roughness",
        "draw.section.roughness",
        ROUGHNESS_LEVELS.map((value, index) => ({
          value,
          html: icon(
            ["roughArchitect", "roughArtist", "roughCartoonist"][index]
          ),
          title: this.t(
            `draw.roughness.${["architect", "artist", "cartoonist"][index]}`
          ),
        })),
        "roughness"
      ),
      this.optionSection<"sharp" | "round">(
        "edges",
        "draw.section.edges",
        (["sharp", "round"] as const).map((value) => ({
          value,
          html: icon(value === "sharp" ? "edgeSharp" : "edgeRound"),
          title: this.t(`draw.edges.${value}`),
        })),
        "edges"
      ),
      this.optionSection<"sharp" | "curved" | "elbow">(
        "arrowShape",
        "draw.section.arrowType",
        (["sharp", "curved", "elbow"] as const).map((value) => ({
          value,
          html: icon(
            value === "sharp"
              ? "shapeSharp"
              : value === "curved"
              ? "shapeCurved"
              : "shapeElbow"
          ),
          title: this.t(`draw.arrowShape.${value}`),
        })),
        "arrowShape"
      ),
      this.arrowheadSection("startArrowhead", "draw.section.startArrowhead"),
      this.arrowheadSection("endArrowhead", "draw.section.endArrowhead"),
      this.optionSection<FontFamilyId>(
        "font",
        "draw.section.font",
        (["hand", "normal", "code"] as const).map((value) => ({
          value,
          html: icon(
            value === "hand"
              ? "fontHand"
              : value === "normal"
              ? "fontNormal"
              : "fontCode"
          ),
          title: this.t(`draw.font.${value}`),
        })),
        "fontFamily"
      ),
      this.optionSection<number>(
        "font",
        "draw.section.fontSize",
        FONT_SIZES.map((value, index) => ({
          value,
          text: ["S", "M", "L", "XL"][index],
          title: this.t(`draw.fontSize.${["s", "m", "l", "xl"][index]}`),
        })),
        "fontSize"
      ),
      this.optionSection<TextAlignment>(
        "font",
        "draw.section.textAlign",
        (["left", "center", "right"] as const).map((value) => ({
          value,
          html: icon(
            value === "left"
              ? "alignLeft"
              : value === "center"
              ? "alignCenter"
              : "alignRight"
          ),
          title: this.t(`draw.align.${value}`),
        })),
        "textAlign"
      ),
      this.opacitySection(),
      this.layerSection(),
      this.actionSection(),
    ];

    for (const section of this.sections) panel.appendChild(section.node);

    return panel;
  }

  private sectionShell(labelKey: string) {
    const node = element("div", "draw-section");
    const label = element("div", "draw-label");
    label.textContent = this.t(labelKey);
    node.appendChild(label);
    return node;
  }

  private colorSection(
    key: Section["key"],
    labelKey: string,
    palette: string[],
    field: "strokeColor" | "backgroundColor"
  ): Section {
    const node = this.sectionShell(labelKey);
    const row = element("div", "draw-swatches");
    const swatches: { value: string; node: HTMLButtonElement }[] = [];

    for (const value of palette) {
      const swatch = button({
        className: "draw-swatch",
        title: value === TRANSPARENT ? this.t("draw.transparent") : value,
        onClick: () => this.engine.setStyle({ [field]: value } as Partial<DrawStyle>),
      });

      if (value === TRANSPARENT) swatch.dataset.transparent = "true";
      else swatch.style.background = value;

      swatches.push({ value, node: swatch });
      row.appendChild(swatch);
    }

    // campo livre para quem quer uma cor que não está na paleta
    const field_ = element("div", "draw-color-field");
    const input = element("input");
    input.type = "color";
    input.title = this.t("draw.custom");
    input.addEventListener("input", () => {
      this.engine.setStyle({ [field]: input.value } as Partial<DrawStyle>);
    });
    input.addEventListener("pointerdown", (event) => event.stopPropagation());
    field_.appendChild(input);
    row.appendChild(field_);

    node.appendChild(row);

    return {
      node,
      key,
      update: (_state, style) => {
        const current = style[field];

        for (const swatch of swatches) {
          swatch.node.setAttribute(
            "aria-pressed",
            String(swatch.value === current)
          );
        }

        if (current !== TRANSPARENT && /^#[0-9a-f]{6}$/i.test(current)) {
          input.value = current;
        }

        field_.style.background = current === TRANSPARENT ? "" : current;
      },
    };
  }

  private optionSection<T>(
    key: Section["key"],
    labelKey: string,
    items: { value: T; html?: string; text?: string; title: string }[],
    field: keyof DrawStyle
  ): Section {
    const node = this.sectionShell(labelKey);
    const row = element("div", "draw-options");
    const buttons: { value: T; node: HTMLButtonElement }[] = [];

    for (const item of items) {
      const node_ = button({
        className: "draw-opt",
        html: item.html,
        text: item.text,
        title: item.title,
        onClick: () =>
          this.engine.setStyle({ [field]: item.value } as unknown as Partial<DrawStyle>),
      });

      buttons.push({ value: item.value, node: node_ });
      row.appendChild(node_);
    }

    node.appendChild(row);

    return {
      node,
      key,
      update: (_state, style) => {
        for (const entry of buttons) {
          entry.node.setAttribute(
            "aria-pressed",
            String(style[field] === (entry.value as unknown))
          );
        }
      },
    };
  }

  private arrowheadSection(
    field: "startArrowhead" | "endArrowhead",
    labelKey: string
  ): Section {
    const iconOf: Record<Arrowhead, string> = {
      none: "headNone",
      arrow: "headArrow",
      triangle: "headTriangle",
      triangleOutline: "headTriangleOutline",
      bar: "headBar",
      dot: "headDot",
      circleOutline: "headCircleOutline",
      diamond: "headDiamond",
    };

    const section = this.optionSection<Arrowhead>(
      "arrowheads",
      labelKey,
      ARROWHEADS.map((value) => ({
        value,
        html: icon(iconOf[value]),
        title: this.t(`draw.arrowhead.${value}`),
      })),
      field
    );

    // a ponta inicial aponta para o outro lado: espelha o glifo
    if (field === "startArrowhead") {
      for (const node of Array.from(
        section.node.querySelectorAll<HTMLElement>(".draw-opt svg")
      )) {
        node.style.transform = "scaleX(-1)";
      }
    }

    return section;
  }

  private opacitySection(): Section {
    const node = this.sectionShell("draw.section.opacity");
    const slider = element("input", "draw-slider");
    slider.type = "range";
    slider.min = "10";
    slider.max = "100";
    slider.step = "10";

    slider.addEventListener("input", () => {
      this.engine.setStyle({ opacity: Number(slider.value) });
    });
    slider.addEventListener("pointerdown", (event) => event.stopPropagation());

    node.appendChild(slider);

    return {
      node,
      key: "opacity",
      update: (_state, style) => {
        slider.value = String(style.opacity);
      },
    };
  }

  private layerSection(): Section {
    const node = this.sectionShell("draw.section.layers");
    const row = element("div", "draw-options");

    const actions = [
      { name: "toBack", icon: "toBack", key: "back" },
      { name: "backward", icon: "backward", key: "down" },
      { name: "forward", icon: "forward", key: "up" },
      { name: "toFront", icon: "toFront", key: "front" },
    ] as const;

    for (const action of actions) {
      row.appendChild(
        button({
          className: "draw-opt",
          html: icon(action.icon),
          title: this.t(`draw.layer.${action.name}`),
          onClick: () => this.engine.changeOrder(action.key),
        })
      );
    }

    node.appendChild(row);

    return { node, key: "layers", update: () => {} };
  }

  private actionSection(): Section {
    const node = this.sectionShell("draw.section.actions");
    const row = element("div", "draw-options");

    row.appendChild(
      button({
        className: "draw-opt",
        html: icon("duplicate"),
        title: this.t("draw.action.duplicate"),
        onClick: () => this.engine.duplicateSelected(),
      })
    );

    const remove = button({
      className: "draw-opt",
      html: icon("trash"),
      title: this.t("draw.action.delete"),
      onClick: () => this.engine.deleteSelected(),
    });
    remove.dataset.danger = "true";
    row.appendChild(remove);

    node.appendChild(row);

    return { node, key: "actions", update: () => {} };
  }

  // --------------------------------------------------------------- rodapé

  private buildFooter() {
    const island = element("div", "draw-island draw-footer");

    this.undoButton = button({
      className: "draw-btn",
      html: icon("undo"),
      title: this.t("draw.action.undo"),
      onClick: () => this.engine.undo(),
    });

    this.redoButton = button({
      className: "draw-btn",
      html: icon("redo"),
      title: this.t("draw.action.redo"),
      onClick: () => this.engine.redo(),
    });

    island.append(this.undoButton, this.redoButton);

    if (this.mode === "board") {
      island.appendChild(element("div", "draw-divider"));

      island.appendChild(
        button({
          className: "draw-btn",
          html: icon("zoomOut"),
          title: this.t("draw.action.zoomOut"),
          onClick: () => this.engine.setZoom(this.engine.getState().zoom - 0.1),
        })
      );

      this.zoomLabel = button({
        className: "draw-zoom",
        text: "100%",
        title: this.t("draw.action.zoomReset"),
        onClick: () => this.engine.setZoom(1),
      });
      island.appendChild(this.zoomLabel);

      island.appendChild(
        button({
          className: "draw-btn",
          html: icon("zoomIn"),
          title: this.t("draw.action.zoomIn"),
          onClick: () => this.engine.setZoom(this.engine.getState().zoom + 0.1),
        })
      );

      island.appendChild(
        button({
          className: "draw-btn",
          html: icon("fit"),
          title: this.t("draw.action.fit"),
          onClick: () => this.engine.zoomToFit(),
        })
      );
    }

    island.appendChild(element("div", "draw-divider"));

    this.clearButton = button({
      className: "draw-btn",
      html: icon("trash"),
      title: this.t("draw.action.clear"),
      onClick: () => {
        if (this.engine.getState().isEmpty) return;
        this.engine.clear();
      },
    });
    this.clearButton.dataset.danger = "true";
    island.appendChild(this.clearButton);

    return island;
  }

  private buildCorner(options: ToolbarOptions) {
    const island = element("div", "draw-island draw-corner");
    let hasAny = false;

    if (this.mode === "page") {
      this.passthroughButton = button({
        className: "draw-btn",
        html: icon("pointerOn"),
        title: this.t("draw.action.passthroughOn"),
        onClick: () =>
          this.engine.setInteractive(!this.engine.getState().interactive),
      });
      island.appendChild(this.passthroughButton);
      hasAny = true;
    }

    if (options.onExport) {
      island.appendChild(
        button({
          className: "draw-btn",
          html: icon("download"),
          title: this.t("draw.action.export"),
          onClick: options.onExport,
        })
      );
      hasAny = true;
    }

    if (options.onCopy) {
      island.appendChild(
        button({
          className: "draw-btn",
          html: icon("copy"),
          title: this.t("draw.action.copy"),
          onClick: options.onCopy,
        })
      );
      hasAny = true;
    }

    if (options.onExit) {
      island.appendChild(element("div", "draw-divider"));
      island.appendChild(
        button({
          className: "draw-btn",
          html: icon("close"),
          title: this.t("draw.action.exit"),
          onClick: options.onExit,
        })
      );
      hasAny = true;
    }

    return hasAny ? island : null;
  }

  /**
   * "Atravessar": o canvas para de receber o ponteiro, então dá para rolar e
   * clicar na página com o desenho ainda à vista. Quem manda nesse estado é o
   * motor — aqui só refletimos, porque escolher uma ferramenta também religa.
   */
  private syncPassthrough(interactive: boolean) {
    this.onInteractiveChange?.(interactive);

    const button = this.passthroughButton;
    if (!button) return;

    button.innerHTML = icon(interactive ? "pointerOn" : "pointerOff");

    const title = this.t(
      interactive ? "draw.action.passthroughOn" : "draw.action.passthroughOff"
    );

    button.title = title;
    button.setAttribute("aria-label", title);
    button.setAttribute("aria-pressed", String(!interactive));
  }

  // -------------------------------------------------------------- update

  update(state: EngineState) {
    for (const [tool, node] of this.toolButtons) {
      node.setAttribute("aria-pressed", String(state.tool === tool));
    }

    this.syncPassthrough(state.interactive);
    this.undoButton.disabled = !state.canUndo;
    this.redoButton.disabled = !state.canRedo;
    this.clearButton.disabled = state.isEmpty;

    if (this.zoomLabel) {
      this.zoomLabel.textContent = `${Math.round(state.zoom * 100)}%`;
    }

    if (this.hint) {
      this.hint.classList.toggle("draw-hidden", !state.isEmpty);
    }

    const hasSelection = state.selectedIds.length > 0;
    const types: ElementType[] = hasSelection
      ? state.selectedTypes
      : state.tool === "selection" || state.tool === "eraser"
      ? []
      : [state.tool as ElementType];

    const visible = types.length > 0;
    this.panel.classList.toggle("draw-hidden", !visible);

    if (!visible) return;

    const sections = sectionsFor(types);
    const style = this.effectiveStyle(state);

    for (const section of this.sections) {
      const show =
        section.key === "layers" || section.key === "actions"
          ? hasSelection
          : sections[section.key];

      section.node.classList.toggle("draw-hidden", !show);
      if (show) section.update(state, style);
    }
  }

  /**
   * Com algo selecionado, o painel mostra o estilo do que está selecionado —
   * não o da próxima figura. É o que torna o painel legível como "as
   * propriedades disto aqui".
   */
  private effectiveStyle(state: EngineState): DrawStyle {
    if (!state.selectedIds.length) return state.style;

    const first = this.engine
      .getElements()
      .find((el) => el.id === state.selectedIds[0]);

    return first ? (first as unknown as DrawStyle) : state.style;
  }
}
