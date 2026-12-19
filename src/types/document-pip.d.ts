/**
 * Tipagem do Document Picture-in-Picture (Chrome 116+), que ainda não está na
 * lib DOM do TypeScript. É ele que permite uma janela flutuante, sempre acima
 * de tudo, com HTML nosso dentro — diferente do PiP de vídeo, que só aceita
 * um <video>.
 */
interface DocumentPictureInPictureOptions {
  width?: number;
  height?: number;
  disallowReturnToOpener?: boolean;
  preferInitialWindowPlacement?: boolean;
}

interface DocumentPictureInPicture extends EventTarget {
  requestWindow(options?: DocumentPictureInPictureOptions): Promise<Window>;
  readonly window: Window | null;
}

interface Window {
  documentPictureInPicture?: DocumentPictureInPicture;
}
