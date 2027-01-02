import { createFormatters } from "../lib/format";
import en from "./en.json";
import es from "./es.json";

export const LOCALES = ["es", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "es"; // also the language of the admin panel

type Key = keyof typeof es;
type PluralBase<K> = K extends `${infer Base}.other` ? Base : never;
type Params = Record<string, string | number>;

// A text without a translation shows in the default language
const TEXTS: Record<Locale, Partial<Record<Key, string>>> = { es, en };

// British dates, to go with the spelling of the texts
const FORMATS: Record<Locale, string> = { es: "es", en: "en-GB" };

function createI18n(locale: Locale) {
  const plurals = new Intl.PluralRules(locale);
  const t = (key: Key, params: Params = {}): string =>
    (TEXTS[locale][key] ?? es[key]).replace(/\{(\w+)\}/g, (match, name: string) =>
      name in params ? String(params[name]) : match,
    );
  const plural = (base: PluralBase<Key>, count: number): string =>
    t(`${base}.${plurals.select(count) === "one" ? "one" : "other"}`, { count });
  return { locale, t, plural, ...createFormatters(FORMATS[locale]) };
}
export type I18n = ReturnType<typeof createI18n>;

const created = new Map<Locale, I18n>();

// Pages and components use `Astro.locals.i18n`, in the language of the visit
export function getI18n(locale: Locale): I18n {
  let i18n = created.get(locale);
  if (!i18n) created.set(locale, (i18n = createI18n(locale)));
  return i18n;
}
