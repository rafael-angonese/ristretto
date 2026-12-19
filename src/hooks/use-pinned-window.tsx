import { useCallback, useEffect, useRef, useState } from "react";
import { minimizeOwnWindow, restoreOwnWindow } from "@/lib/extension";
import { translate } from "@/lib/i18n";

/**
 * "Fixar": move o app inteiro para uma janela flutuante que fica sempre acima
 * de tudo (Document Picture-in-Picture).
 *
 * O truque é mover o próprio nó do React (`#root`) para o documento da janela
 * flutuante. O React continua funcionando normalmente, porque os listeners
 * ficam no container, que viaja junto.
 *
 * A janela flutuante morre junto com o documento que a abriu, então a janela
 * de origem não é fechada — só minimizada, e restaurada ao desafixar.
 */

export const supportsPinning =
  typeof window !== "undefined" && "documentPictureInPicture" in window;

interface Options {
  width?: number;
  height?: number;
}

export function usePinnedWindow({ width = 420, height = 560 }: Options = {}) {
  const [pinned, setPinned] = useState(false);
  /**
   * Body da janela flutuante. Os portais do Radix precisam dele: sem isso o
   * modal de confirmação abre no documento de origem, que está minimizado.
   */
  const [portalContainer, setPortalContainer] = useState<HTMLElement | null>(
    null
  );
  const pipRef = useRef<Window | null>(null);

  const unpin = useCallback(() => {
    pipRef.current?.close();
  }, []);

  const pin = useCallback(async () => {
    if (!supportsPinning || pipRef.current) return;

    const root = document.getElementById("root");
    if (!root) return;

    try {
      const pip = await window.documentPictureInPicture!.requestWindow({
        width,
        height,
      });

      // estilos: a janela flutuante nasce com um documento vazio
      document.head
        .querySelectorAll('style, link[rel="stylesheet"]')
        .forEach((node) => {
          pip.document.head.appendChild(node.cloneNode(true));
        });

      pip.document.documentElement.className =
        document.documentElement.className;
      pip.document.body.className = document.body.className;
      pip.document.body.style.margin = "0";
      pip.document.body.style.background =
        getComputedStyle(document.body).backgroundColor || "#09090b";

      const placeholder = document.createElement("div");
      placeholder.style.cssText =
        "display:flex;height:100vh;align-items:center;justify-content:center;" +
        "font:13px system-ui;color:#a1a1aa;text-align:center;padding:24px";
      placeholder.textContent = translate("window.pinnedPlaceholder");
      document.body.appendChild(placeholder);

      pip.document.body.appendChild(root);
      pipRef.current = pip;
      setPortalContainer(pip.document.body);
      setPinned(true);

      // com o app flutuando, a janela de origem só atrapalha
      void minimizeOwnWindow();

      pip.addEventListener(
        "pagehide",
        () => {
          document.body.appendChild(root);
          placeholder.remove();
          pipRef.current = null;
          setPortalContainer(null);
          setPinned(false);
          void restoreOwnWindow();
        },
        { once: true }
      );
    } catch (error) {
      console.error("[ristretto] não foi possível fixar a janela:", error);
    }
  }, [height, width]);

  // fechar a janela de origem com o app fixado deixaria a flutuante órfã
  useEffect(() => {
    const onUnload = () => pipRef.current?.close();
    window.addEventListener("pagehide", onUnload);
    return () => window.removeEventListener("pagehide", onUnload);
  }, []);

  return { pinned, pin, unpin, supportsPinning, portalContainer };
}
