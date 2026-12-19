/**
 * O mapa `BACKGROUNDS` precisa listar as mesmas paletas de
 * `src/styles/themes.css` e `src/lib/color-themes.generated.ts`.
 *
 * Aplica modo e paleta antes de qualquer pintura. Precisa ser um arquivo em
 * `public/` e não um `<script>` inline porque a CSP da MV3 proíbe inline —
 * mesmo motivo do `newtab-boot.js`.
 *
 * Também define `--boot-bg`, o fundo que os HTMLs usam enquanto o bundle não
 * carregou: um valor fixo mostraria o fundo errado em qualquer paleta que não
 * seja a padrão.
 */
(function () {
  var BACKGROUNDS = {"default":["#ffffff","#09090b"],"ristretto":["#fff9f0","#321b14"],"latte":["#eff1f5","#1e1e2e"],"frappe":["#eff1f5","#303446"],"macchiato":["#eff1f5","#24273a"],"mocha":["#eff1f5","#1e1e2e"],"modern-minimal":["#ffffff","#171717"],"clean-slate":["#f8fafc","#0f172a"],"graphite":["#f0f0f0","#1a1a1a"],"mono":["#ffffff","#0a0a0a"],"caffeine":["#f9f9f9","#111111"],"mocha-mousse":["#f1f0e5","#2d2521"],"tangerine":["#e8ebed","#1c2433"],"amber-minimal":["#ffffff","#171717"],"sunset-horizon":["#fff9f5","#2a2024"],"nature":["#f8f5f0","#1c2a1f"],"ocean-breeze":["#f0f8ff","#0f172a"],"perpetuity":["#e8f0f0","#0a1a20"],"kodama-grove":["#e4d7b0","#3a3529"],"violet-bloom":["#fdfdfd","#1a1b1e"],"amethyst-haze":["#f8f7fa","#1a1823"],"cosmic-night":["#f5f5ff","#0f0f1a"],"midnight-bloom":["#f9f9f9","#1a1d23"],"northern-lights":["#f9f9fa","#1a1d23"],"bubblegum":["#f6e6ee","#12242e"],"candyland":["#f7f9fa","#1a1d23"],"pastel-dreams":["#f7f3f9","#1c1917"],"soft-pop":["#f7f9f3","#000000"],"quantum-rose":["#fff0f8","#1a0922"],"neo-brutalism":["#ffffff","#000000"],"cyberpunk":["#f8f9fa","#0c0c1d"],"retro-arcade":["#fdf6e3","#002b36"],"starry-night":["#f5f7fa","#181a24"],"notebook":["#f9f9f9","#2b2b2b"],"vintage-paper":["#f5f1e6","#2d2621"],"elegant-luxury":["#faf7f5","#1c1917"]};

  function read(key) {
    try {
      return localStorage.getItem(key);
    } catch (error) {
      // storage bloqueado (modo restrito do navegador): cai no padrão
      return null;
    }
  }

  var root = document.documentElement;

  // O next-themes grava a string crua, não JSON.
  var mode = read("theme");
  if (mode !== "light" && mode !== "dark") {
    mode = matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  }
  root.classList.remove("light", "dark");
  root.classList.add(mode);

  var palette = read("color_theme") || "default";
  // paleta removida do catálogo desde que foi salva
  if (!BACKGROUNDS[palette]) palette = "default";

  if (palette !== "default") {
    root.setAttribute("data-theme", palette);
  } else {
    root.removeAttribute("data-theme");
  }

  root.style.setProperty(
    "--boot-bg",
    BACKGROUNDS[palette][mode === "dark" ? 1 : 0]
  );
})();
