/**
 * Estado do modo desenho, visto de fora.
 *
 * O dock flutuante precisa saber se o Draw está ligado **nesta página** para
 * acender a bolinha e decidir o que o próximo clique faz. Os dois são content
 * scripts da mesma extensão, no mesmo frame — logo, dividem o mesmo mundo
 * isolado e o mesmo `window`. É por aí que conversam: sem ida e volta ao
 * service worker (que não saberia responder por aba) e sem escrever nada no
 * DOM da página.
 */

export type DrawOverlayPhase = "on" | "minimized";

export interface DrawOverlayHandle {
  phase: DrawOverlayPhase;
  /** Esconde o desenho sem perder a cena nem o histórico — e o traz de volta. */
  toggleMinimized: () => void;
  close: () => void;
}

const CHANGE_EVENT = "ristretto:draw-overlay";

declare global {
  interface Window {
    __ristrettoDrawOverlay?: DrawOverlayHandle;
  }
}

export function getDrawOverlay(): DrawOverlayHandle | null {
  return window.__ristrettoDrawOverlay ?? null;
}

export function setDrawOverlay(handle: DrawOverlayHandle | null) {
  if (handle) window.__ristrettoDrawOverlay = handle;
  else delete window.__ristrettoDrawOverlay;

  announceDrawOverlay();
}

/** Avisa quem estiver ouvindo que abriu, minimizou, voltou ou fechou. */
export function announceDrawOverlay() {
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT));
}

export function onDrawOverlayChange(listener: () => void) {
  window.addEventListener(CHANGE_EVENT, listener);
  return () => window.removeEventListener(CHANGE_EVENT, listener);
}
