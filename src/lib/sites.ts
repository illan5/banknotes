import { DEFAULT_LOCALE, type Locale } from "../i18n";

// Each language has its own domain, with the same paths. The English one is not bought yet:
// it goes here and in `domains` of cloudflare.config.ts.
const SITES: Partial<Record<string, Locale>> = {
  "billetesdelola.com": "es",
};
// To see the English site in development: http://en.localhost:4321
if (import.meta.env.DEV) SITES["en.localhost"] = "en";

export const findLocale = (hostname: string): Locale => SITES[hostname] ?? DEFAULT_LOCALE;
