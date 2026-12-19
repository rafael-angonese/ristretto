/**
 * Catálogo de papéis de parede.
 *
 * Mesma ideia da lofi-tab — listas estáticas de URLs remotas, sem API nem
 * chave — com duas diferenças que o acervo pedia: cada item carrega de quem é
 * e de onde veio (o rodapé do desktop e a aba de ajustes leem daqui), e as
 * coleções são separadas para o sorteio poder limitar o escopo.
 *
 * O que vai para o localStorage continua sendo só o valor de `background-image`.
 * Nada aqui guarda estado: o id some assim que o usuário escolhe, e é
 * `findWallpaper` que reencontra os créditos a partir do valor salvo.
 */

import { GHIBLI_GIFS } from "./gifs";
import { GHIBLI_IMAGES } from "./images";
import { GRADIENTS } from "./gradients";
import type { RemoteWallpaperSeed, Wallpaper, WallpaperKind } from "./types";

export type { Wallpaper, WallpaperKind } from "./types";

export const WALLPAPER_STORAGE_KEY = "wallpaper";
export const CUSTOM_WALLPAPERS_STORAGE_KEY = "custom_wallpapers";
export const RANDOM_WALLPAPER_STORAGE_KEY = "wallpaper_random";

const GHIBLI_CREDIT = "Studio Ghibli";

/** Fonte oficial da liberação das imagens pelo estúdio. */
export const GHIBLI_SOURCE = "https://www.ghibli.jp/info/013344/";

const toWallpaper =
  (kind: WallpaperKind, credit: string) =>
  (seed: RemoteWallpaperSeed): Wallpaper => ({
    id: seed.id,
    kind,
    value: seed.url,
    preview: seed.url,
    title: seed.title,
    year: seed.year,
    credit,
    source: seed.source,
  });

export const IMAGE_WALLPAPERS: Wallpaper[] = GHIBLI_IMAGES.map(
  toWallpaper("image", GHIBLI_CREDIT)
);

export const GIF_WALLPAPERS: Wallpaper[] = GHIBLI_GIFS.map(
  toWallpaper("gif", GHIBLI_CREDIT)
);

export const GRADIENT_WALLPAPERS: Wallpaper[] = GRADIENTS.map((seed) => ({
  id: seed.id,
  kind: "gradient" as const,
  value: seed.css,
  preview: seed.css,
  title: seed.title,
}));

/**
 * O padrão é um gradiente porque é a única coleção que não depende da rede:
 * uma aba nova aberta offline tem que pintar alguma coisa.
 */
export const DEFAULT_WALLPAPER = GRADIENT_WALLPAPERS[0].value;

/**
 * As duas fotos que vinham dentro da extensão saíram. Quem já tinha uma delas
 * salva apontaria para um arquivo que não existe mais — daí a troca na
 * abertura, uma única vez.
 */
const LEGACY_WALLPAPERS = new Set([
  "/wallpapers/default.webp",
  "/wallpapers/1.webp",
]);

export function isLegacyWallpaper(value: string) {
  return LEGACY_WALLPAPERS.has(value);
}

/**
 * O que o usuário colou vira papel de parede, ou não vira nada.
 *
 * O valor entra cru num `background-image: url(...)`, então o esquema é a
 * única defesa que existe aqui: `http(s)` para link e `data:` de imagem para
 * quem cola um arquivo já codificado. Qualquer outro (`javascript:`, `file:`,
 * endereço sem esquema) volta como `null` para quem chamou avisar.
 *
 * Não diz se o link carrega, só se dá para tentar: isso quem responde é o
 * próprio servidor, e a aba de ajustes confere antes de guardar.
 */
export function normalizeWallpaperUrl(input: string): string | null {
  const value = input.trim();
  if (!value) return null;

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return null;
  }

  if (parsed.protocol === "http:" || parsed.protocol === "https:") return value;
  if (parsed.protocol === "data:" && /^data:image\//i.test(value)) return value;

  return null;
}

/**
 * Um papel de parede "Seus" não tem título nem crédito: é o arquivo que o
 * usuário subiu (um `data:`) ou o link que ele colou. No link a própria URL
 * serve de fonte, e a miniatura ganha o atalho para onde a imagem mora; num
 * `data:` não há para onde mandar ninguém.
 *
 * O índice entra no id só para a lista ter chave estável.
 */
export function customWallpaper(value: string, index: number): Wallpaper {
  const remote = value.startsWith("http://") || value.startsWith("https://");

  return {
    id: `custom-${index}`,
    kind: "custom",
    value,
    preview: value,
    source: remote ? value : undefined,
  };
}

/** "Spirited Away, 2001" — o filme com o ano, quando se sabe qual é. */
export function wallpaperLabel(wallpaper: Wallpaper) {
  if (!wallpaper.title) return "";
  return wallpaper.year
    ? `${wallpaper.title}, ${wallpaper.year}`
    : wallpaper.title;
}

export const WALLPAPER_COLLECTIONS = {
  image: IMAGE_WALLPAPERS,
  gif: GIF_WALLPAPERS,
  gradient: GRADIENT_WALLPAPERS,
} as const;

// ------------------------------------------------------------------ pintura

const GRADIENT_PREFIXES = [
  "linear-gradient(",
  "radial-gradient(",
  "conic-gradient(",
  "repeating-linear-gradient(",
  "repeating-radial-gradient(",
];

export function isGradient(value: string) {
  return GRADIENT_PREFIXES.some((prefix) => value.startsWith(prefix));
}

/**
 * Valor pronto para `style.backgroundImage`. Gradiente vai cru; o resto vira
 * `url(...)` — com as aspas que um `data:` de upload exige.
 */
export function wallpaperBackgroundImage(value: string) {
  return isGradient(value) ? value : `url("${value.replace(/"/g, '\\"')}")`;
}

// ---------------------------------------------------------------- consultas

const BY_VALUE = new Map<string, Wallpaper>(
  [...IMAGE_WALLPAPERS, ...GIF_WALLPAPERS, ...GRADIENT_WALLPAPERS].map(
    (wallpaper) => [wallpaper.value, wallpaper]
  )
);

/** O papel de parede do catálogo com esse valor, se vier de alguma coleção. */
export function findWallpaper(value: string): Wallpaper | undefined {
  return BY_VALUE.get(value);
}

// ----------------------------------------------------------------- sorteio

export type RandomScope = "all" | "image" | "gif" | "gradient" | "custom";

export const RANDOM_SCOPES: RandomScope[] = [
  "all",
  "image",
  "gif",
  "gradient",
  "custom",
];

export interface RandomWallpaperSettings {
  enabled: boolean;
  scope: RandomScope;
}

export const DEFAULT_RANDOM_SETTINGS: RandomWallpaperSettings = {
  enabled: true,
  scope: "gif",
};

/** `all` junta as três coleções e o que o usuário trouxe. */
function randomPool(scope: RandomScope, customs: string[]): string[] {
  if (scope === "custom") return customs;
  if (scope !== "all") {
    return WALLPAPER_COLLECTIONS[scope].map((wallpaper) => wallpaper.value);
  }

  return [...IMAGE_WALLPAPERS, ...GIF_WALLPAPERS, ...GRADIENT_WALLPAPERS]
    .map((wallpaper) => wallpaper.value)
    .concat(customs);
}

/**
 * Sorteia um papel de parede do escopo. `current` é descartado do sorteio para
 * a nova aba não repetir a anterior — a não ser que o escopo tenha um item só.
 *
 * Devolve `null` quando o escopo está vazio (sorteio em "Seus" sem nenhuma
 * imagem adicionada): quem chama mantém o papel atual em vez de apagar a tela.
 */
export function pickRandomWallpaper(
  scope: RandomScope,
  customs: string[] = [],
  current?: string
): string | null {
  const pool = randomPool(scope, customs);
  if (pool.length === 0) return null;

  const candidates =
    pool.length > 1 ? pool.filter((value) => value !== current) : pool;

  return candidates[Math.floor(Math.random() * candidates.length)];
}
