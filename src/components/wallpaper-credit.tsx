"use client";

import { useT } from "@/lib/i18n";
import { GHIBLI_SOURCE, findWallpaper, wallpaperLabel } from "@/lib/wallpapers";

interface Props {
  /** O valor que está pintando o desktop. */
  wallpaper: string;
}

/**
 * O crédito fica na tela, não escondido nos ajustes: as imagens são do acervo
 * que o Studio Ghibli liberou, e quem está olhando para uma delas tem que
 * conseguir ver de quem é e de onde veio sem abrir nada.
 *
 * Mesmo formato do rodapé da lofi-tab (`src/App.js`): canto inferior esquerdo,
 * link cru, sem cápsula nem ícone. A sombra é a única liberdade — lá o fundo
 * era sempre um GIF escuro, aqui pode cair num gradiente claro.
 *
 * Gradientes e uploads não têm a quem creditar; nesses o rodapé não existe.
 */
export function WallpaperCredit({ wallpaper }: Props) {
  const { t } = useT();
  const current = findWallpaper(wallpaper);

  if (!current?.credit) return null;

  const label = wallpaperLabel(current);
  const sourceLabel =
    current.kind === "gif"
      ? t("wallpaper.gifSource")
      : t("wallpaper.imageSource");

  return (
    <footer className="fixed bottom-3 left-4 z-30 text-base leading-snug text-white/85 [text-shadow:0_1px_3px_rgb(0_0_0/0.75)]">
      {label && <p>{label}</p>}

      <p>
        {current.source && (
          <>
            <a
              href={current.source}
              target="_blank"
              rel="noreferrer noopener"
              className="underline-offset-2 hover:underline"
            >
              {sourceLabel}
            </a>
            <span className="mx-1.5 text-white/50">|</span>
          </>
        )}

        <a
          href={GHIBLI_SOURCE}
          target="_blank"
          rel="noreferrer noopener"
          className="underline-offset-2 hover:underline"
        >
          {current.credit}
        </a>
      </p>
    </footer>
  );
}
