/**
 * Configuração do dock flutuante — o menu de apps sobreposto às páginas.
 *
 * Mora no `chrome.storage.local` porque três contextos precisam dele: a tela
 * de ajustes, o service worker (que registra ou remove o content script) e o
 * próprio dock, injetado em páginas de outra origem.
 */
export const DOCK_STORAGE_KEY = "overlayDock";

export const DOCK_POSITIONS = ["bottom", "top", "left", "right"] as const;

export type DockPosition = (typeof DOCK_POSITIONS)[number];

export interface DockSettings {
  enabled: boolean;
  /** Âncora padrão — define também a orientação (horizontal ou vertical). */
  position: DockPosition;
  /** Recolhido: só a alcinha fica à vista, sem sumir de vez. */
  collapsed: boolean;
  /**
   * Posição livre, em pixels, quando o usuário arrasta pela alça. `null`
   * volta para a âncora de `position`.
   */
  offset: { x: number; y: number } | null;
}

export const defaultDockSettings = (): DockSettings => ({
  enabled: false,
  position: "bottom",
  collapsed: false,
  offset: null,
});

/** Origens que o dock precisa para ser injetado. */
export const DOCK_ORIGINS = ["https://*/*", "http://*/*"];
