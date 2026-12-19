import {
  DOCK_APPS_STORAGE_KEY,
  defaultDockAppsSettings,
  normalizeDockAppsSettings,
  type DockAppsSettings,
} from "@/lib/dock-apps";

/**
 * Onde a escolha de apps das docks fica guardada.
 *
 * Em dois lugares, de propósito: `localStorage` para as páginas do Ristretto
 * (leitura síncrona, sem piscar na primeira pintura) e `chrome.storage.local`
 * para o dock flutuante, que roda como content script na página dos outros e
 * não enxerga o nosso `localStorage`.
 *
 * Mesma forma do store de idioma: um store externo, sem contexto de React, de
 * onde qualquer janela acompanha a mudança.
 */

const listeners = new Set<() => void>();

function read(): DockAppsSettings {
  try {
    const stored = localStorage.getItem(DOCK_APPS_STORAGE_KEY);
    return normalizeDockAppsSettings(stored ? JSON.parse(stored) : null);
  } catch {
    // sem localStorage ou JSON corrompido: cai no padrão
    return defaultDockAppsSettings();
  }
}

let current: DockAppsSettings = read();

/**
 * Snapshot estável para `useSyncExternalStore` — a referência só muda quando a
 * configuração muda de verdade.
 */
export function getDockAppsSettings(): DockAppsSettings {
  return current;
}

export function saveDockAppsSettings(next: DockAppsSettings) {
  current = normalizeDockAppsSettings(next);

  try {
    localStorage.setItem(DOCK_APPS_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // ignora: a mudança ainda vale para esta página
  }

  // o dock flutuante não lê o nosso localStorage
  try {
    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      void chrome.storage.local.set({ [DOCK_APPS_STORAGE_KEY]: current });
    }
  } catch {
    // fora da extensão
  }

  listeners.forEach((listener) => listener());
}

export function subscribeDockApps(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// as janelas do Ristretto compartilham a origem: mudar nos ajustes precisa
// alcançar a dock da nova aba aberta em outra janela
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== DOCK_APPS_STORAGE_KEY) return;

    try {
      current = normalizeDockAppsSettings(
        event.newValue ? JSON.parse(event.newValue) : null
      );
    } catch {
      current = defaultDockAppsSettings();
    }

    listeners.forEach((listener) => listener());
  });
}
