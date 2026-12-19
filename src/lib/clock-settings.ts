import { useSyncExternalStore } from "react";

/**
 * Onde o relógio do desktop fica — e se fica.
 *
 * Nasceu centralizado e sem escapatória: quem usa o workspace cheio de
 * janelas via a hora atravessada por trás delas, e quem não queria relógio
 * nenhum não tinha como desligar. As duas saídas moram aqui.
 *
 * Store externo em vez de `useLocalStorage` pelo mesmo motivo dos ajustes do
 * papel de parede (`wallpaper-adjustments.ts`): quem escreve é a tela de
 * ajustes, quem desenha é o `Desktop`, e as duas podem estar em janelas
 * diferentes — a de ajustes é destacável. Sem store a prévia não acompanharia
 * o clique.
 */

export const CLOCK_SETTINGS_STORAGE_KEY = "desktop_clock";

/**
 * Nove âncoras, na ordem em que aparecem na grade 3x3 da tela de ajustes —
 * linha de cima, do meio e de baixo. Reordenar aqui reordena a grade.
 */
export const CLOCK_POSITIONS = [
  "top-left",
  "top-center",
  "top-right",
  "middle-left",
  "center",
  "middle-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
] as const;

export type ClockPosition = (typeof CLOCK_POSITIONS)[number];

/**
 * `auto` pergunta ao `Intl` o que o idioma escolhido faz — en marca 12 horas,
 * pt-BR e es marcam 24. As outras duas mandam no idioma, para quem fala
 * inglês e conta as horas até 24 (ou o contrário).
 */
export const CLOCK_FORMATS = ["auto", "12h", "24h"] as const;

export type ClockFormat = (typeof CLOCK_FORMATS)[number];

export interface ClockSettings {
  /** Desligado, o relógio não é renderizado — não é só opacidade zero. */
  visible: boolean;
  position: ClockPosition;
  format: ClockFormat;
}

/** O que a extensão sempre fez: visível, no meio e no formato do idioma. */
export const DEFAULT_CLOCK_SETTINGS: ClockSettings = {
  visible: true,
  position: "center",
  format: "auto",
};

// ------------------------------------------------------------------ layout

interface ClockAnchor {
  /** Alinhamentos do flex que levam o relógio até a âncora. */
  align: string;
  justify: string;
  /**
   * `true` só no terço do meio da horizontal. O AM/PM usa isso: centralizado,
   * ele precisa sair da conta da largura para os dígitos ficarem no eixo;
   * encostado numa borda, largura zero só o jogaria para fora da tela.
   */
  horizontallyCentered: boolean;
}

const ANCHORS: Record<ClockPosition, ClockAnchor> = {
  "top-left": {
    align: "items-start",
    justify: "justify-start",
    horizontallyCentered: false,
  },
  "top-center": {
    align: "items-start",
    justify: "justify-center",
    horizontallyCentered: true,
  },
  "top-right": {
    align: "items-start",
    justify: "justify-end",
    horizontallyCentered: false,
  },
  "middle-left": {
    align: "items-center",
    justify: "justify-start",
    horizontallyCentered: false,
  },
  center: {
    align: "items-center",
    justify: "justify-center",
    horizontallyCentered: true,
  },
  "middle-right": {
    align: "items-center",
    justify: "justify-end",
    horizontallyCentered: false,
  },
  "bottom-left": {
    align: "items-end",
    justify: "justify-start",
    horizontallyCentered: false,
  },
  "bottom-center": {
    align: "items-end",
    justify: "justify-center",
    horizontallyCentered: true,
  },
  "bottom-right": {
    align: "items-end",
    justify: "justify-end",
    horizontallyCentered: false,
  },
};

export function clockAnchor(position: ClockPosition) {
  return ANCHORS[position] ?? ANCHORS.center;
}

/**
 * O tamanho sai da posição em vez de ser mais um controle.
 *
 * No centro o relógio é o fundo da tela e pode ser enorme; num canto ele vira
 * um canto da tela, e os mesmos 11rem comeriam metade da área útil e passariam
 * por baixo das janelas. Dois degraus resolvem sem pedir mais uma decisão de
 * quem só queria tirar a hora do meio.
 */
export function clockFontSize(position: ClockPosition) {
  return position === "center"
    ? "clamp(4rem,13vw,11rem)"
    : "clamp(2.5rem,6vw,5rem)";
}

// ------------------------------------------------------------------ formato

/** pt-BR e es marcam 24 horas, en marca 12 — quem decide é o Intl. */
function localeUsesTwelveHour(locale: string): boolean {
  return (
    new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions()
      .hour12 ?? false
  );
}

/** O formato que vale: a escolha explícita, ou o do idioma quando é `auto`. */
export function usesTwelveHour(format: ClockFormat, locale: string): boolean {
  if (format === "12h") return true;
  if (format === "24h") return false;
  return localeUsesTwelveHour(locale);
}

// ------------------------------------------------------------------- store

/** Aceita objeto parcial ou adulterado; campo inválido cai no padrão. */
export function normalizeClockSettings(raw: unknown): ClockSettings {
  const source = (raw ?? {}) as Partial<Record<keyof ClockSettings, unknown>>;

  const position = (CLOCK_POSITIONS as readonly string[]).includes(
    source.position as string
  )
    ? (source.position as ClockPosition)
    : DEFAULT_CLOCK_SETTINGS.position;

  const format = (CLOCK_FORMATS as readonly string[]).includes(
    source.format as string
  )
    ? (source.format as ClockFormat)
    : DEFAULT_CLOCK_SETTINGS.format;

  return {
    visible:
      typeof source.visible === "boolean"
        ? source.visible
        : DEFAULT_CLOCK_SETTINGS.visible,
    position,
    format,
  };
}

function read(): ClockSettings {
  try {
    const stored = localStorage.getItem(CLOCK_SETTINGS_STORAGE_KEY);
    if (!stored) return DEFAULT_CLOCK_SETTINGS;
    return normalizeClockSettings(JSON.parse(stored));
  } catch {
    // storage bloqueado ou JSON quebrado
    return DEFAULT_CLOCK_SETTINGS;
  }
}

const listeners = new Set<() => void>();

let current: ClockSettings =
  typeof window === "undefined" ? DEFAULT_CLOCK_SETTINGS : read();

function emit() {
  listeners.forEach((listener) => listener());
}

function same(a: ClockSettings, b: ClockSettings) {
  return (
    a.visible === b.visible &&
    a.position === b.position &&
    a.format === b.format
  );
}

function onStorage(event: StorageEvent) {
  if (event.key !== CLOCK_SETTINGS_STORAGE_KEY) return;

  const next = event.newValue
    ? normalizeClockSettings(JSON.parse(event.newValue))
    : DEFAULT_CLOCK_SETTINGS;

  if (same(next, current)) return;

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

export function setClockSettings(value: ClockSettings) {
  const next = normalizeClockSettings(value);
  if (same(next, current)) return;

  current = next;

  try {
    localStorage.setItem(CLOCK_SETTINGS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignora: o ajuste ainda vale para esta sessão
  }

  emit();
}

export function useClockSettings() {
  const settings = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  return {
    settings,
    setSettings: setClockSettings,
    setVisible: (visible: boolean) =>
      setClockSettings({ ...settings, visible }),
    setPosition: (position: ClockPosition) =>
      setClockSettings({ ...settings, position }),
    setFormat: (format: ClockFormat) =>
      setClockSettings({ ...settings, format }),
  };
}
