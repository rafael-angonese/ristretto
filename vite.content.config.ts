import { defineConfig } from "vite";
import { fileURLToPath, URL } from "node:url";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/**
 * Build à parte do script que é injetado na janela do YouTube.
 *
 * `chrome.scripting.executeScript({ files })` carrega um script clássico: não
 * pode conter `import`. O build principal faz code splitting e geraria um, daí
 * este bundle em IIFE, autossuficiente.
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
      entry: r("./src/float-player-ui.ts"),
      formats: ["iife"],
      name: "RistrettoFloatPlayer",
      fileName: () => "float-player-ui.js",
    },
  },
});
