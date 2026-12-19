/**
 * O que a nova aba mostra.
 *
 * O `chrome_url_overrides` do manifest é estático: não existe API para
 * registrar ou remover o override em runtime. Mas a página aberta pelo
 * override pode mandar a aba para outro lugar — inclusive para a nova aba do
 * Chrome.
 *
 * `location.href` não chega lá (página web não navega para `chrome://`), e
 * `chrome://newtab` voltaria para cá, porque é justamente o endereço que o
 * override intercepta. O caminho que funciona é `chrome.tabs.update` com o
 * endereço real da NTP — e ele não exige a permissão "tabs".
 */

export type NewTabMode = "ristretto" | "native" | "blank" | "url";

/**
 * A nova aba do Chrome. `chrome://newtab` é o apelido que o override
 * intercepta; este é o destino real, e o Chrome deixa a extensão navegar até
 * ele (só URLs que derrubam o navegador, tipo `chrome://crash`, são barradas).
 *
 * É a NTP do Google. O Chrome tem uma variante para quem usa outro buscador
 * (`chrome://new-tab-page-third-party`), mas ela abre vazia — não é a nova
 * aba do DuckDuckGo/Bing, só uma casca sem conteúdo. Para esse caso o caminho
 * é apontar o modo "url" para o buscador preferido.
 */
export const NATIVE_NEW_TAB_URL = "chrome://new-tab-page/";

export interface NewTabSettings {
  mode: NewTabMode;
  /** Site para onde ir quando `mode === "url"`. */
  url: string;
}

export const NEWTAB_SETTINGS_KEY = "newtab_settings";

export const DEFAULT_NEWTAB_SETTINGS: NewTabSettings = {
  mode: "ristretto",
  url: "",
};

const MODES: NewTabMode[] = ["ristretto", "native", "blank", "url"];

/**
 * `public/newtab-boot.js` lê essa mesma chave em JS puro, antes do bundle.
 * Mudou a forma do objeto aqui? Mude lá também.
 */
export function readNewTabSettings(): NewTabSettings {
  if (typeof localStorage === "undefined") return DEFAULT_NEWTAB_SETTINGS;

  try {
    const raw = localStorage.getItem(NEWTAB_SETTINGS_KEY);
    if (!raw) return DEFAULT_NEWTAB_SETTINGS;

    const parsed = JSON.parse(raw) as Partial<NewTabSettings> | null;
    if (!parsed || typeof parsed !== "object") return DEFAULT_NEWTAB_SETTINGS;

    return {
      mode: MODES.includes(parsed.mode as NewTabMode)
        ? (parsed.mode as NewTabMode)
        : "ristretto",
      url: typeof parsed.url === "string" ? parsed.url : "",
    };
  } catch (error) {
    console.warn("[ristretto] newtab_settings inválido:", error);
    return DEFAULT_NEWTAB_SETTINGS;
  }
}

export function saveNewTabSettings(settings: NewTabSettings) {
  try {
    localStorage.setItem(NEWTAB_SETTINGS_KEY, JSON.stringify(settings));
  } catch (error) {
    console.error("[ristretto] falha ao salvar newtab_settings:", error);
  }
}

/**
 * Só http(s): `javascript:` e `data:` virariam execução arbitrária na origem
 * da extensão, que tem acesso às APIs do chrome.
 */
export function normalizeRedirectUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

/**
 * `?workspace=1` marca as aberturas intencionais (popup, atalho, instalação).
 * Sem isso, trocar o modo da nova aba quebraria o próprio botão "Abrir" do
 * popup — ele abre o mesmo `newtab.html`.
 */
export function isWorkspaceTab() {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).has("workspace");
}

export function shouldMountWorkspace() {
  return isWorkspaceTab() || readNewTabSettings().mode === "ristretto";
}
