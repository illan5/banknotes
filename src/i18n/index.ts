import es from "./es.json";

export const locale = "es";

type Key = keyof typeof es;
type PluralBase<K> = K extends `${infer Base}.other` ? Base : never;
type Params = Record<string, string | number>;

const plurals = new Intl.PluralRules(locale);

export function t(key: Key, params: Params = {}): string {
  return es[key].replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

export function plural(base: PluralBase<Key>, count: number): string {
  return t(`${base}.${plurals.select(count) === "one" ? "one" : "other"}`, { count });
}
