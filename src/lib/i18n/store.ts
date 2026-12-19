import {
  detectLocale,
  normalizeLocale,
  LOCALE_STORAGE_KEY,
  type Locale,
} from "./locales";

/**
 * Idioma atual, fora do React.
 *
 * É um store próprio (e não um contexto) porque o `t()` também é chamado de
 * lugares sem árvore React — o service worker e o script injetado na janela do
 * player. As páginas se inscrevem via `useSyncExternalStore`.
 */

const listeners = new Set<() => void>();

function read(): Locale {
  try {
    const stored = normalizeLocale(localStorage.getItem(LOCALE_STORAGE_KEY));
    if (stored) return stored;
  } catch {
    // sem localStorage (service worker): cai na detecção
  }

  return detectLocale();
}

let current: Locale = read();

export function getLocale(): Locale {
  return current;
}

export function setLocale(locale: Locale) {
  if (locale === current) return;

  current = locale;

  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // ignora: a troca ainda vale para esta página
  }

  // o service worker não lê localStorage
  try {
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      void chrome.storage.local.set({ [LOCALE_STORAGE_KEY]: locale });
    }
  } catch {
    // fora da extensão
  }

  listeners.forEach((listener) => listener());
}

export function subscribeLocale(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// janelas do Ristretto compartilham a origem: trocar o idioma numa delas
// precisa atualizar as outras
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== LOCALE_STORAGE_KEY) return;

    const next = normalizeLocale(event.newValue);
    if (!next || next === current) return;

    current = next;
    listeners.forEach((listener) => listener());
  });
}
