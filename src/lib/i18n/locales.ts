export const LOCALES = ["en", "pt-BR", "es"] as const;

export type Locale = (typeof LOCALES)[number];

/** Chave compartilhada: localStorage nas páginas, chrome.storage no worker. */
export const LOCALE_STORAGE_KEY = "language";

export function normalizeLocale(value: string | null | undefined): Locale | null {
  if (!value) return null;
  if ((LOCALES as readonly string[]).includes(value)) return value as Locale;

  // "pt", "pt-PT", "pt-br" caem em pt-BR; "es-AR" em es
  const base = value.toLowerCase().split("-")[0];
  if (base === "pt") return "pt-BR";
  if (base === "es") return "es";
  if (base === "en") return "en";

  return null;
}

/** Idioma do navegador, usado enquanto o usuário não escolher um. */
export function detectLocale(): Locale {
  if (typeof navigator === "undefined") return "en";

  for (const candidate of navigator.languages ?? [navigator.language]) {
    const match = normalizeLocale(candidate);
    if (match) return match;
  }

  return "en";
}
