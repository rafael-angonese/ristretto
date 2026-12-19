import { useSyncExternalStore } from "react";
import {
  COLOR_THEME_STORAGE_KEY,
  DEFAULT_COLOR_THEME,
  applyColorTheme,
  isColorThemeId,
  readStoredColorTheme,
} from "./color-themes";

/**
 * Paleta atual, fora do React.
 *
 * Store e não contexto pelo mesmo motivo do idioma: as três páginas da
 * extensão (nova aba, popup, janela solta) montam árvores separadas, e um
 * provider teria de ser repetido em cada entry point. As páginas se inscrevem
 * por `useSyncExternalStore`.
 *
 * O modo claro/escuro continua sendo do next-themes — este store cuida só da
 * paleta, que é ortogonal a ele.
 */

const listeners = new Set<() => void>();

let current = readStoredColorTheme();

export function getColorThemeId() {
  return current;
}

export function setColorThemeId(id: string) {
  const next = isColorThemeId(id) ? id : DEFAULT_COLOR_THEME;
  if (next === current) return;

  current = next;
  applyColorTheme(next);

  try {
    localStorage.setItem(COLOR_THEME_STORAGE_KEY, next);
  } catch {
    // ignora: a troca ainda vale para esta página
  }

  listeners.forEach((listener) => listener());
}

export function subscribeColorTheme(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useColorTheme() {
  const colorTheme = useSyncExternalStore(
    subscribeColorTheme,
    getColorThemeId,
    getColorThemeId
  );

  return { colorTheme, setColorTheme: setColorThemeId };
}

let syncing = false;

/**
 * Faz esta janela acompanhar trocas de paleta feitas nas outras.
 *
 * Precisa ser chamada pelos entry points, e não acontecer ao importar o
 * módulo: o seletor de paletas só existe na janela de ajustes, então as outras
 * páginas nunca chegariam a carregar este arquivo e ficariam paradas na paleta
 * com que abriram.
 */
export function startColorThemeSync() {
  if (syncing || typeof window === "undefined") return;
  syncing = true;

  // As janelas do Ristretto compartilham a origem, então o `storage` dispara
  // em todas menos na que escreveu.
  window.addEventListener("storage", (event) => {
    if (event.key !== COLOR_THEME_STORAGE_KEY) return;

    const next = isColorThemeId(event.newValue)
      ? event.newValue
      : DEFAULT_COLOR_THEME;
    if (next === current) return;

    current = next;
    applyColorTheme(next);
    listeners.forEach((listener) => listener());
  });
}
