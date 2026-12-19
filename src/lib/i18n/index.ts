import { useCallback, useSyncExternalStore } from "react";
import type { TranslationKey } from "./en";
import { translate, type Vars } from "./translate";
import { getLocale, setLocale, subscribeLocale } from "./store";
import {
  LOCALES,
  LOCALE_STORAGE_KEY,
  normalizeLocale,
  type Locale,
} from "./locales";

export { LOCALES, LOCALE_STORAGE_KEY, normalizeLocale };
export { getLocale, setLocale };
export { translate };
export type { Locale, TranslationKey };

/**
 * Hook de tradução. Sem provider de propósito: o idioma é um store externo,
 * e assim qualquer componente (ou janela flutuante) acompanha a troca.
 */
export function useT() {
  const locale = useSyncExternalStore(subscribeLocale, getLocale, getLocale);

  const t = useCallback(
    (key: TranslationKey, vars?: Vars) => translate(key, vars, locale),
    [locale]
  );

  return { t, locale, setLocale };
}
