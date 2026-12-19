"use client";

import { useEffect, useRef } from "react";
import { useTheme } from "next-themes";
import {
  copyCanvas,
  createDrawBoard,
  parseScene,
  type DrawBoard,
} from "@/lib/draw/board";
import { translate, type TranslationKey } from "@/lib/i18n";

/**
 * A lousa: o mesmo Draw do overlay, numa janela em branco.
 *
 * O desenho em si não é React — é o motor de `lib/draw`, montado num shadow
 * root. Este componente só dá a ele um lugar para morar, o idioma e o tema,
 * e guarda a cena no localStorage como os outros apps fazem.
 */

const STORAGE_KEY = "draw-scene";

function loadScene() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? parseScene(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

export function DrawBoardApp() {
  const containerRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<DrawBoard | null>(null);
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const host = document.createElement("div");
    container.appendChild(host);

    const board = createDrawBoard({
      host,
      mode: "board",
      t: (key) => translate(key as TranslationKey),
      initialElements: loadScene(),
      onSceneChange: (scene) => {
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(scene));
        } catch {
          // cota estourada: a cena continua na tela, só não sobrevive ao reload
        }
      },
      onCopy: () => {
        const canvas = boardRef.current?.engine.exportCanvas({
          background: "#ffffff",
        });

        if (canvas) void copyCanvas(canvas);
      },
    });

    boardRef.current = board;

    // a Excalifont pode chegar depois do primeiro quadro
    void document.fonts?.ready.then(() => board.engine.render());

    return () => {
      board.destroy();
      boardRef.current = null;
    };
  }, []);

  useEffect(() => {
    boardRef.current?.setTheme(resolvedTheme === "dark" ? "dark" : "light");
  }, [resolvedTheme]);

  return <div ref={containerRef} className="relative h-full w-full" />;
}
