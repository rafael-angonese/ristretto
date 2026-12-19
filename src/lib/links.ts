/**
 * Links externos do projeto num lugar só — menu do logo e aba Apoio apontam
 * para as mesmas URLs.
 */

import { isExtension } from "@/lib/extension";

export const LINKS = {
  github: "https://github.com/rafael-angonese/ristretto",
  linkedin: "https://www.linkedin.com/in/rafael-angonese",
  coffee: "https://buymeacoffee.com/rafael.angonese",
} as const;

/**
 * A página de avaliações só existe para quem instalou pela loja: em dev o
 * `runtime.id` é de extensão descompactada e o link cairia em 404.
 */
export function storeReviewUrl(): string | null {
  if (!isExtension) return null;

  return `https://chromewebstore.google.com/detail/${chrome.runtime.id}/reviews`;
}

export function openExternal(url: string) {
  window.open(url, "_blank", "noopener");
}
