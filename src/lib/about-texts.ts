import { env } from "cloudflare:workers";
import { getI18n, type Locale } from "../i18n";

// The texts of the about page that an admin can write. The title is the only one required.
export const ABOUT_TEXTS = {
  title: { key: "about.title", max: 80, isLong: false },
  story: { key: "about.story", max: 3000, isLong: true },
  planTitle: { key: "about.planTitle", max: 80, isLong: false },
  plan: { key: "about.plan", max: 3000, isLong: true },
  signature: { key: "about.signature", max: 40, isLong: false },
} as const;
export type AboutField = keyof typeof ABOUT_TEXTS;
export type AboutTexts = Record<AboutField, string>;

export const aboutFields = Object.keys(ABOUT_TEXTS) as AboutField[];

const mapFields = (value: (field: AboutField) => string) =>
  Object.fromEntries(aboutFields.map((field) => [field, value(field)])) as AboutTexts;

export async function getAboutTexts(locale: Locale): Promise<AboutTexts> {
  const { results } = await env.DB.prepare("SELECT key, text FROM site_texts WHERE locale = ?")
    .bind(locale)
    .all<{ key: string; text: string }>();
  const saved = new Map(results.map(({ key, text }) => [key, text]));
  const { t } = getI18n(locale);
  return mapFields((field) => saved.get(ABOUT_TEXTS[field].key) ?? t(ABOUT_TEXTS[field].key));
}

// A blank line starts another paragraph
export const splitParagraphs = (text: string) => text.split(/\n\s*\n/).filter((part) => part.trim());

// What was typed, clean, and the fields that are not valid
export function parseAboutTexts(form: FormData): { texts: AboutTexts; invalid: AboutField[] } {
  const texts = mapFields((field) => {
    const value = form.get(field);
    const text = typeof value === "string" ? value.normalize("NFC").replace(/\r\n?/g, "\n").trim() : "";
    return ABOUT_TEXTS[field].isLong ? text : text.replace(/\s+/g, " ");
  });
  const invalid = aboutFields.filter(
    (field) =>
      texts[field].length > ABOUT_TEXTS[field].max ||
      /[^\P{Cc}\n]/u.test(texts[field]) ||
      !form.has(field) ||
      (field === "title" && !texts.title),
  );
  return { texts, invalid };
}

export async function saveAboutTexts(locale: Locale, texts: AboutTexts): Promise<void> {
  await env.DB.batch(
    aboutFields.map((field) =>
      env.DB.prepare(
        `INSERT INTO site_texts (key, locale, text) VALUES (?, ?, ?)
         ON CONFLICT (key, locale) DO UPDATE SET text = excluded.text`,
      ).bind(ABOUT_TEXTS[field].key, locale, texts[field]),
    ),
  );
}
