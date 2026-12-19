import { createRoot } from "react-dom/client";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { App } from "@/App";
import { isWorkspaceTab, shouldMountWorkspace } from "@/lib/newtab-mode";
import { translate } from "@/lib/i18n/translate";
import { startColorThemeSync } from "@/lib/color-theme-store";
import "@/styles/globals.css";
import "@/styles/fonts.css";

// A aba que o Chrome abre e uma nova aba, nao o Ristretto: o titulo segue o
// idioma escolhido, como qualquer outro texto. `?workspace=1` e uma abertura
// intencional (popup, atalho) — ai e a janela do app, e vale o nome dele.
document.title = isWorkspaceTab() ? "Ristretto" : translate("newtab.title");

// Nova aba apontada para outra coisa nas configuracoes: o `newtab-boot.js` ja
// desviou a aba ou a deixou em branco — montar o workspace aqui desfaria isso.
if (shouldMountWorkspace()) {
  const container = document.getElementById("root");

  if (!container) {
    throw new Error("#root nao encontrado em newtab.html");
  }

  startColorThemeSync();

  // Sem StrictMode de proposito: os timers/audio do app usam efeitos com
  // side-effect unico e o double-invoke do StrictMode os dispara duas vezes.
  createRoot(container).render(
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      disableTransitionOnChange
    >
      <App />
      <Toaster />
    </ThemeProvider>
  );
}
