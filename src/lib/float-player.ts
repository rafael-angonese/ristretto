/**
 * Roda DENTRO da aba do vídeo (a janela do player que a extensão abre).
 * Precisa ser autossuficiente: o Chrome serializa a função para injetar, então
 * ela não pode referenciar nada de fora deste corpo.
 *
 * O mecanismo é o mesmo da extensão de Picture-in-Picture do Google
 * (GoogleChromeLabs/picture-in-picture-chrome-extension):
 *
 *   1. escolher o **maior vídeo com mídia carregada** que permita PiP — não o
 *      primeiro <video> da página, que no YouTube costuma ser um preview;
 *   2. chamar `requestPictureInPicture()` nele;
 *   3. clicar de novo desfaz (toggle).
 *
 * Depois disso, como extra, tenta levar o player inteiro (com os controles do
 * YouTube) numa janela Document PiP — se falhar, o PiP de vídeo já garantiu a
 * janelinha flutuante sempre acima de tudo.
 */
export async function floatPlayerInPage(): Promise<{
  ready: boolean;
  ok?: boolean;
  toggled?: boolean;
  mode?: string;
  error?: string;
}> {
  // toggle: acionar de novo devolve o vídeo para a página
  const floating = window.documentPictureInPicture?.window;
  if (floating) {
    floating.close();
    return { ready: true, ok: true, toggled: true };
  }

  if (document.pictureInPictureElement) {
    await document.exitPictureInPicture();
    return { ready: true, ok: true, toggled: true };
  }

  const videos = Array.from(document.querySelectorAll("video"))
    .filter((video) => video.readyState !== 0)
    .filter((video) => !video.disablePictureInPicture)
    .sort((a, b) => {
      const rectA = a.getClientRects()[0] ?? { width: 0, height: 0 };
      const rectB = b.getClientRects()[0] ?? { width: 0, height: 0 };
      return rectB.width * rectB.height - rectA.width * rectA.height;
    });

  const video = videos[0];
  if (!video) return { ready: false };

  // --- caminho principal: PiP de vídeo, igual ao do Google
  try {
    await video.requestPictureInPicture();

    video.setAttribute("__ristretto_pip__", "true");
    video.addEventListener(
      "leavepictureinpicture",
      () => video.removeAttribute("__ristretto_pip__"),
      { once: true }
    );

    return { ready: true, ok: true, mode: "video" };
  } catch (videoPipError) {
    // --- extra: leva o player inteiro, com os controles do YouTube
    const player = document.querySelector<HTMLElement>("#movie_player");

    if (player && player.contains(video) && window.documentPictureInPicture) {
      const parent = player.parentElement;
      const nextSibling = player.nextSibling;
      const playerStyle = player.getAttribute("style") ?? "";
      const videoStyle = video.getAttribute("style") ?? "";
      const wasPlaying = !video.paused;

      try {
        const pip = await window.documentPictureInPicture.requestWindow({
          width: 480,
          height: 290,
        });

        pip.document.body.style.cssText =
          "margin:0;background:#000;overflow:hidden";

        // o player do YouTube não se redimensiona fora do documento original
        const fit = () => {
          player.style.width = `${pip.innerWidth}px`;
          player.style.height = `${pip.innerHeight}px`;
          video.style.width = "100%";
          video.style.height = "100%";
          video.style.left = "0px";
          video.style.top = "0px";
          video.style.objectFit = "contain";
        };

        pip.document.body.append(player);
        fit();
        pip.addEventListener("resize", fit);
        if (wasPlaying) void video.play();

        pip.addEventListener(
          "pagehide",
          () => {
            player.setAttribute("style", playerStyle);
            video.setAttribute("style", videoStyle);

            if (nextSibling) parent?.insertBefore(player, nextSibling);
            else parent?.appendChild(player);

            // o YouTube refaz o layout do player ao receber um resize
            window.dispatchEvent(new Event("resize"));
            if (wasPlaying) void video.play();
          },
          { once: true }
        );

        return { ready: true, ok: true, mode: "document" };
      } catch {
        // devolve o erro do caminho principal, que é o que importa
      }
    }

    return {
      ready: true,
      ok: false,
      error: (videoPipError as Error).name,
    };
  }
}
