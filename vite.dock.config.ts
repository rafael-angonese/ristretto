import { defineConfig } from "vite";
import { fileURLToPath, URL } from "node:url";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

/** Mesma razão do vite.content.config: content script não aceita `import`. */
export default defineConfig({
  resolve: {
    alias: { "@": r("./src") },
  },
  build: {
    outDir: "dist",
    emptyOutDir: false,
    target: "chrome114",
    lib: {
      entry: r("./src/overlay-dock.ts"),
      formats: ["iife"],
      name: "RistrettoOverlayDock",
      fileName: () => "overlay-dock.js",
    },
  },
});
