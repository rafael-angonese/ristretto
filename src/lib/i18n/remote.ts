/**
 * Tradução para content scripts.
 *
 * Os dicionários inteiros (três idiomas) pesam ~40 kB — muito para um bundle
 * que entra em toda página visitada. Aqui o script pede ao service worker
 * apenas as chaves que vai usar; o dicionário fica só no background, que é
 * carregado uma vez por navegador.
 */

export type RemoteStrings = Record<string, string>;

export async function fetchStrings(keys: string[]): Promise<RemoteStrings> {
  try {
    const resposta = (await chrome.runtime.sendMessage({
      type: "i18n:strings",
      keys,
    })) as RemoteStrings | undefined;

    return resposta ?? {};
  } catch {
    return {};
  }
}

/** Interpolação igual à do `translate`, sem arrastar o dicionário junto. */
export function formatString(
  template: string | undefined,
  vars?: Record<string, string | number>
) {
  if (!template) return "";
  if (!vars) return template;

  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match
  );
}
