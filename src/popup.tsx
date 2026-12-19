import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@/components/theme-provider";
import { PopupPanel } from "@/components/popup-panel";
import { startColorThemeSync } from "@/lib/color-theme-store";
import "@/styles/globals.css";
import "@/styles/fonts.css";

const container = document.getElementById("root");

if (!container) {
  throw new Error("#root nao encontrado em popup.html");
}

startColorThemeSync();

// o popup compartilha a origem (e o localStorage) com a nova aba, entao o
// next-themes le o mesmo tema escolhido no app
createRoot(container).render(
  <ThemeProvider
    attribute="class"
    defaultTheme="system"
    enableSystem
    disableTransitionOnChange
  >
    <div className="font-satoshi antialiased">
      <PopupPanel />
    </div>
  </ThemeProvider>
);
