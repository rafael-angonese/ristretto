import {
  COLOR_THEME_GROUPS,
  type ColorThemeGroup,
  type ColorThemeMeta,
} from "./color-themes.generated";

export type { ColorThemeGroup, ColorThemeMeta };

/** Compartilhada com `public/theme-boot.js` — mudar aqui pede mudar lá. */
export const COLOR_THEME_STORAGE_KEY = "color_theme";

/** A paleta do `:root` / `.dark` no globals.css — sem `data-theme`. */
export const DEFAULT_COLOR_THEME = "default";

const DEFAULT_THEME: ColorThemeMeta = {
  id: DEFAULT_COLOR_THEME,
  label: "Default",
  swatches: {
    light: ["#18181b", "#f4f4f5", "#ffffff"],
    dark: ["#fafafa", "#27272a", "#09090b"],
  },
};

/**
 * O catálogo gerado com a paleta embutida na frente dos neutros, para que
 * sempre haja um caminho de volta ao visual padrão.
 */
export const COLOR_THEME_GROUPS_ALL: ColorThemeGroup[] = (() => {
  const neutral = COLOR_THEME_GROUPS.findIndex(
    (group) => group.id === "neutral"
  );

  if (neutral === -1) {
    return [
      { id: "neutral", label: "Neutral", themes: [DEFAULT_THEME] },
      ...COLOR_THEME_GROUPS,
    ];
  }

  return COLOR_THEME_GROUPS.map((group, index) =>
    index === neutral
      ? { ...group, themes: [DEFAULT_THEME, ...group.themes] }
      : group
  );
})();

export const COLOR_THEMES: ColorThemeMeta[] = COLOR_THEME_GROUPS_ALL.flatMap(
  (group) => group.themes
);

const COLOR_THEMES_BY_ID = new Map(
  COLOR_THEMES.map((theme) => [theme.id, theme])
);

export function isColorThemeId(value: unknown): value is string {
  return typeof value === "string" && COLOR_THEMES_BY_ID.has(value);
}

export function getColorTheme(id: string): ColorThemeMeta {
  return COLOR_THEMES_BY_ID.get(id) ?? DEFAULT_THEME;
}

/**
 * Aplica a paleta ao documento. O `theme-boot.js` faz o mesmo antes da
 * primeira pintura; aqui é para as trocas em tempo de execução.
 */
export function applyColorTheme(id: string) {
  const root = document.documentElement;

  if (id === DEFAULT_COLOR_THEME) {
    root.removeAttribute("data-theme");
  } else {
    root.setAttribute("data-theme", id);
  }
}

export function readStoredColorTheme(): string {
  try {
    const stored = localStorage.getItem(COLOR_THEME_STORAGE_KEY);
    // Cobre uma paleta removida do catálogo depois de ter sido salva.
    return isColorThemeId(stored) ? stored : DEFAULT_COLOR_THEME;
  } catch {
    return DEFAULT_COLOR_THEME;
  }
}
