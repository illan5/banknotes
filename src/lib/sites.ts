import shareEn from "../assets/share-en.jpg?url";
import shareEs from "../assets/share.jpg?url";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "../i18n";

interface Site {
  origin: string;
  shareImage: string; // the preview of the pages without one of their own: it has the title on it
  // The about page: Lola introduces herself, or it tells the story of the collection, with the
  // portrait of the person who brought the first banknote next to hers
  about: "owner" | "collection";
}

// Each language has its own domain, with the same paths. They are also in `domains` of
// cloudflare.config.ts. What can differ between the two sites is here, in src/i18n and in the
// texts and descriptions of each language that are written in /admin.
export const SITES: Record<Locale, Site> = {
  es: {
    origin: import.meta.env.DEV ? "http://localhost:4321" : "https://billetesdelola.com",
    shareImage: shareEs,
    about: "owner",
  },
  en: {
    origin: import.meta.env.DEV ? "http://en.localhost:4321" : "https://banknotesoftheworld.com",
    shareImage: shareEn,
    about: "collection",
  },
};

const findSite = (hostname: string) =>
  LOCALES.find((locale) => new URL(SITES[locale].origin).hostname === hostname);

export const findLocale = (hostname: string): Locale => findSite(hostname) ?? DEFAULT_LOCALE;

// The same address without www, or undefined when it has none
export function withoutWww({ hostname, pathname, search }: URL): string | undefined {
  const locale = hostname.startsWith("www.") ? findSite(hostname.slice(4)) : undefined;
  return locale && siteUrl(locale, `${pathname}${search}`);
}

// The same page in another language. The path always stays a path, even one like //example.com.
export const siteUrl = (locale: Locale, path: string): string => `${SITES[locale].origin}${path}`;
