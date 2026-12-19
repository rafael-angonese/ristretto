import { createContext, useContext, type ReactNode } from "react";

/**
 * Onde os portais do Radix (dialog, alert, select, dropdown, popover) devem
 * montar.
 *
 * Por padrão eles montam no `document.body`. Isso quebra quando o app está
 * fixado: o React continua rodando no documento da janela de origem — que
 * está minimizada —, então o modal abre lá e o usuário só vê a ação não
 * acontecer. Com o app flutuando, o container passa a ser o `body` da janela
 * flutuante.
 */
const PortalContainerContext = createContext<HTMLElement | null>(null);

export function PortalContainerProvider({
  container,
  children,
}: {
  container: HTMLElement | null;
  children: ReactNode;
}) {
  return (
    <PortalContainerContext.Provider value={container}>
      {children}
    </PortalContainerContext.Provider>
  );
}

/** `undefined` deixa o Radix usar o padrão (o body do documento atual). */
export function usePortalContainer(): HTMLElement | undefined {
  return useContext(PortalContainerContext) ?? undefined;
}
