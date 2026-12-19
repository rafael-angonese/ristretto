import { useSyncExternalStore } from "react";

/**
 * Ajustes de imagem do papel de parede — brilho, contraste, saturação e
 * desfoque. Viram um `filter` CSS aplicado só na camada do fundo, nunca na
 * interface por cima dela.
 *
 * Store e não `useLocalStorage` porque quem escreve (a tela de ajustes) e quem
 * desenha (o `App`) são componentes distintos, e às vezes janelas distintas —
 * a aba de ajustes pode ser destacada. Sem isso o arrastar do slider não teria
 * prévia.
 */

export const WALLPAPER_ADJUSTMENTS_STORAGE_KEY = "wallpaper_adjustments";

export interface WallpaperAdjustments {
  /** Porcentagem; 100 é a imagem como ela é. */
  brightness: number;
  contrast: number;
  saturation: number;
  /** Raio em pixels; 0 é sem desfoque. */
  blur: number;
}

export type AdjustmentKey = keyof WallpaperAdjustments;

/**
 * Limites e passo de cada controle. A UI monta os sliders a partir daqui e a
 * leitura do storage valida contra os mesmos números.
 *
 * A ordem das chaves é a ordem dos sliders na tela — desfoque primeiro, que é
 * o ajuste que mais muda a cara do fundo. Reordenar aqui reordena a UI.
 */
export const ADJUSTMENT_RANGES = {
  blur: { min: 0, max: 24, step: 1, fallback: 0, unit: "px" },
  brightness: { min: 20, max: 150, step: 1, fallback: 100, unit: "%" },
  contrast: { min: 50, max: 150, step: 1, fallback: 100, unit: "%" },
  saturation: { min: 0, max: 200, step: 1, fallback: 100, unit: "%" },
} as const satisfies Record<
  AdjustmentKey,
  { min: number; max: number; step: number; fallback: number; unit: string }
>;

/** Derivado do objeto acima, então nenhum controle novo fica de fora. */
export const ADJUSTMENT_KEYS = Object.keys(
  ADJUSTMENT_RANGES
) as AdjustmentKey[];

/** Neutro de propósito: quem nunca mexeu vê o papel de parede intacto. */
export const DEFAULT_ADJUSTMENTS: WallpaperAdjustments = {
  brightness: ADJUSTMENT_RANGES.brightness.fallback,
  contrast: ADJUSTMENT_RANGES.contrast.fallback,
  saturation: ADJUSTMENT_RANGES.saturation.fallback,
  blur: ADJUSTMENT_RANGES.blur.fallback,
};

export function isDefaultAdjustments(value: WallpaperAdjustments) {
  return ADJUSTMENT_KEYS.every((key) => value[key] === DEFAULT_ADJUSTMENTS[key]);
}

/**
 * O `filter` da camada de fundo, ou `undefined` quando nada foi mexido — vale
 * evitar a propriedade, porque um `filter` não-nenhum promove a camada a
 * composição própria mesmo sem efeito visível.
 */
export function wallpaperFilterCss(value: WallpaperAdjustments) {
  if (isDefaultAdjustments(value)) return undefined;

  return [
    `brightness(${value.brightness}%)`,
    `contrast(${value.contrast}%)`,
    `saturate(${value.saturation}%)`,
    `blur(${value.blur}px)`,
  ].join(" ");
}

/**
 * Quanto a camada precisa transbordar da viewport.
 *
 * O desfoque come as bordas: sem folga, as laterais do papel de parede
 * aparecem esmaecidas. Duas vezes o raio põe a parte desbotada para fora da
 * tela (o container recorta).
 */
export function wallpaperBleedPx(value: WallpaperAdjustments) {
  return value.blur > 0 ? value.blur * 2 : 0;
}

// ------------------------------------------------------------------- store

function clamp(key: AdjustmentKey, raw: unknown) {
  const range = ADJUSTMENT_RANGES[key];
  if (typeof raw !== "number" || !Number.isFinite(raw)) return range.fallback;
  return Math.min(range.max, Math.max(range.min, Math.round(raw)));
}

/** Aceita objeto parcial ou adulterado; campo inválido cai no padrão. */
export function normalizeAdjustments(raw: unknown): WallpaperAdjustments {
  const source = (raw ?? {}) as Partial<Record<AdjustmentKey, unknown>>;

  return {
    brightness: clamp("brightness", source.brightness),
    contrast: clamp("contrast", source.contrast),
    saturation: clamp("saturation", source.saturation),
    blur: clamp("blur", source.blur),
  };
}

function read(): WallpaperAdjustments {
  try {
    const stored = localStorage.getItem(WALLPAPER_ADJUSTMENTS_STORAGE_KEY);
    if (!stored) return DEFAULT_ADJUSTMENTS;
    return normalizeAdjustments(JSON.parse(stored));
  } catch {
    // storage bloqueado ou JSON quebrado
    return DEFAULT_ADJUSTMENTS;
  }
}

const listeners = new Set<() => void>();

let current: WallpaperAdjustments =
  typeof window === "undefined" ? DEFAULT_ADJUSTMENTS : read();

function emit() {
  listeners.forEach((listener) => listener());
}

function onStorage(event: StorageEvent) {
  if (event.key !== WALLPAPER_ADJUSTMENTS_STORAGE_KEY) return;

  const next = event.newValue
    ? normalizeAdjustments(JSON.parse(event.newValue))
    : DEFAULT_ADJUSTMENTS;

  if (JSON.stringify(next) === JSON.stringify(current)) return;

  current = next;
  emit();
}

/**
 * O listener de `storage` entra junto com o primeiro assinante e sai com o
 * último — assim as janelas do Ristretto acompanham umas às outras sem que
 * cada entry point precise ligar nada.
 */
function subscribe(listener: () => void) {
  if (listeners.size === 0 && typeof window !== "undefined") {
    window.addEventListener("storage", onStorage);
  }

  listeners.add(listener);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
    }
  };
}

function getSnapshot() {
  return current;
}

export function setWallpaperAdjustments(value: WallpaperAdjustments) {
  const next = normalizeAdjustments(value);
  if (JSON.stringify(next) === JSON.stringify(current)) return;

  current = next;

  try {
    localStorage.setItem(
      WALLPAPER_ADJUSTMENTS_STORAGE_KEY,
      JSON.stringify(next)
    );
  } catch {
    // ignora: o ajuste ainda vale para esta sessão
  }

  emit();
}

export function useWallpaperAdjustments() {
  const adjustments = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return {
    adjustments,
    setAdjustments: setWallpaperAdjustments,
    setAdjustment: (key: AdjustmentKey, raw: number) =>
      setWallpaperAdjustments({ ...adjustments, [key]: raw }),
    resetAdjustments: () => setWallpaperAdjustments(DEFAULT_ADJUSTMENTS),
    isDefault: isDefaultAdjustments(adjustments),
  };
}
