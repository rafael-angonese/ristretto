import { defineConfig } from "vite";
import { fileURLToPath, URL } from "node:url";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/**
 * Bundle do modo desenho, injetado sob demanda na aba ativa.
 *
 * Mesma razão dos outros dois configs: `chrome.scripting.executeScript`
 * carrega script clássico, sem `import`. Aqui isso pesa mais que nos demais —
 * roughjs e perfect-freehand entram no pacote — e é justamente por isso que
 * ele não é um content script registrado: só chega na página quando a pessoa
 * pede para desenhar.
 */
export default defineConfig({
  resolve: {
    alias: { "@": r("./src") },
  },
  build: {
    outDir: "dist",
    emptyOutDir: false,
    target: "chrome114",
    lib: {
      entry: r("./src/overlay-draw.ts"),
      formats: ["iife"],
      name: "RistrettoDraw",
      fileName: () => "overlay-draw.js",
    },
  },
});
