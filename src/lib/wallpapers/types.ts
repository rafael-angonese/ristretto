/**
 * Um papel de parede é sempre um valor de `background-image`: `url(...)` para
 * foto, GIF e upload; `linear-gradient(...)` para os gradientes. Guardar o
 * valor já pronto evita um `kind` para o desktop interpretar na hora de pintar
 * — ele só joga a string no estilo.
 *
 * O que fica no localStorage continua sendo essa string, igual ao que já havia
 * antes das coleções — uploads em `data:` seguem válidos sem migração. A
 * exceção são as duas fotos embutidas, que saíram: `isLegacyWallpaper` troca
 * quem ainda tiver uma delas salva.
 */

export type WallpaperKind = "image" | "gif" | "gradient" | "custom";

export interface Wallpaper {
  id: string;
  kind: WallpaperKind;
  /** Valor de `background-image` — `url(...)` ou `linear-gradient(...)`. */
  value: string;
  /** O que a miniatura mostra: a mesma URL, ou o próprio gradiente. */
  preview: string;
  /**
   * O filme, quando dá para afirmar qual é. Fica vazio nos uploads e nos GIFs
   * cujo quadro não identifica a obra — e aí o rodapé mostra só a fonte.
   */
  title?: string;
  /** Ano de estreia do filme, ao lado do título. */
  year?: number;
  /** A quem creditar. Gradientes e uploads não têm a quem. */
  credit?: string;
  /** Onde a imagem foi publicada. */
  source?: string;
}

/** Entrada crua das listas remotas — o catálogo completa `kind` e `credit`. */
export interface RemoteWallpaperSeed {
  id: string;
  title?: string;
  year?: number;
  url: string;
  source: string;
}

export interface GradientSeed {
  id: string;
  title: string;
  css: string;
}
