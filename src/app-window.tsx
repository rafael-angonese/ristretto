import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { AppWindowPage } from "@/components/app-window-page";
import { startColorThemeSync } from "@/lib/color-theme-store";
import "@/styles/globals.css";
import "@/styles/fonts.css";

const container = document.getElementById("root");

if (!container) {
  throw new Error("#root nao encontrado em app.html");
}

startColorThemeSync();

createRoot(container).render(
  <ThemeProvider
    attribute="class"
    defaultTheme="system"
    enableSystem
    disableTransitionOnChange
  >
    <AppWindowPage />
    <Toaster />
  </ThemeProvider>
);
