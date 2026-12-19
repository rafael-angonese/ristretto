import { en, type TranslationKey } from "./en";
import { ptBR } from "./pt-BR";
import { es } from "./es";
import { getLocale } from "./store";
import type { Locale } from "./locales";

/**
 * Tradução pura, sem React.
 *
 * Mora separada do `index.ts` porque os content scripts (dock flutuante e
 * barra do player) importam daqui: puxar o hook traria o React junto e
 * inflaria um bundle que é injetado em toda página visitada.
 */

const DICTIONARIES: Record<Locale, Record<TranslationKey, string>> = {
  en,
  "pt-BR": ptBR,
  es,
};

export type Vars = Record<string, string | number>;

function format(template: string, vars?: Vars) {
  if (!vars) return template;

  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in vars ? String(vars[key]) : match
  );
}

export function translate(
  key: TranslationKey,
  vars?: Vars,
  locale: Locale = getLocale()
) {
  const dictionary = DICTIONARIES[locale] ?? en;
  return format(dictionary[key] ?? en[key], vars);
}
