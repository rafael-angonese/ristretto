import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": r("./src") },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    // Chrome 114+ (MV3 com service worker ES module e offscreen documents)
    target: "chrome114",
    sourcemap: false,
    rollupOptions: {
      input: {
        newtab: r("./newtab.html"),
        popup: r("./popup.html"),
        app: r("./app.html"),
        offscreen: r("./offscreen.html"),
        background: r("./src/background.ts"),
      },
      output: {
        // o manifest aponta para background.js na raiz, entao esse entry nao pode ter hash
        // o manifest aponta para background.js na raiz, entao esse entry nao
        // pode ter hash
        entryFileNames: (chunk) =>
          chunk.name === "background" ? "background.js" : "assets/[name]-[hash].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
});
