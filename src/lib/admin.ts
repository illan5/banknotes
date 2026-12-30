import { env } from "cloudflare:workers";
import { locale } from "../i18n";
import type { BanknoteInput } from "./banknote-input";
import type { ValidImage } from "./images";

export interface FormOptions {
  countries: { code: string; currencyCode: string }[];
  currencies: { code: string; name: string }[];
  friends: string[];
}

// Choices for the banknote form. Each country comes with its main active currency.
export async function getFormOptions(): Promise<FormOptions> {
  const [countries, currencies, friends] = await env.DB.batch([
    env.DB.prepare(
      `SELECT country_code AS code, currency_code AS currencyCode, min(position - 100 * is_active) AS rank
       FROM currency_countries JOIN currencies ON code = currency_code
       GROUP BY country_code`,
    ),
    env.DB.prepare(
      `SELECT c.code, coalesce(t.name, c.code) AS name FROM currencies c
       LEFT JOIN currency_translations t ON t.currency_code = c.code AND t.locale = ?`,
    ).bind(locale),
    env.DB.prepare("SELECT name FROM friends"),
  ]);
  return {
    countries: countries.results as FormOptions["countries"],
    currencies: currencies.results as FormOptions["currencies"],
    friends: (friends.results as { name: string }[])
      .map(({ name }) => name)
      .sort((a, b) => a.localeCompare(b, locale)),
  };
}

export async function findUnknownCodes(input: BanknoteInput): Promise<("country" | "currency")[]> {
  const row = await env.DB.prepare(
    `SELECT EXISTS (SELECT 1 FROM currency_countries WHERE country_code = ?) AS country,
            EXISTS (SELECT 1 FROM currencies WHERE code = ?) AS currency`,
  )
    .bind(input.countryCode, input.currencyCode)
    .first<{ country: number; currency: number }>();
  return (["country", "currency"] as const).filter((name) => !row?.[name]);
}

export interface PhotoPair {
  cropped: ValidImage;
  original: ValidImage;
}

const CONTENT_TYPES = { webp: "image/webp", jpg: "image/jpeg" };

// The crop goes under public/ and the full photo under private/ with the same name.
// Returns the public key.
async function storePhoto({ cropped, original }: PhotoPair, stored: string[]): Promise<string> {
  const name = `banknotes/${crypto.randomUUID()}`;
  const put = async (key: string, { bytes, extension }: ValidImage) => {
    stored.push(key);
    await env.PHOTOS.put(key, bytes, { httpMetadata: { contentType: CONTENT_TYPES[extension] } });
  };
  const publicKey = `public/${name}.${cropped.extension}`;
  await Promise.all([
    put(publicKey, cropped),
    put(`private/${name}.${original.extension}`, original),
  ]);
  return publicKey;
}

export async function createBanknote(
  input: BanknoteInput,
  front: PhotoPair,
  back: PhotoPair | null,
): Promise<number> {
  const stored: string[] = [];
  try {
    const frontKey = await storePhoto(front, stored);
    const backKey = back && (await storePhoto(back, stored));

    const { friendName, description } = input;
    // A friend is reused when the name matches, whatever the capitals
    const statements = [
      env.DB.prepare(
        `INSERT INTO friends (name) SELECT ?1
         WHERE ?1 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM friends WHERE name = ?1 COLLATE NOCASE)`,
      ).bind(friendName),
      env.DB.prepare(
        `INSERT INTO banknotes (currency_code, country_code, denomination, year, friend_id,
                                front_photo_key, back_photo_key, status)
         VALUES (?1, ?2, ?3, ?4, (SELECT id FROM friends WHERE name = ?5 COLLATE NOCASE), ?6, ?7, ?8)`,
      ).bind(
        input.currencyCode,
        input.countryCode,
        input.denomination,
        input.year,
        friendName,
        frontKey,
        backKey,
        input.status,
      ),
    ];
    if (description) {
      statements.push(
        env.DB.prepare(
          `INSERT INTO banknote_translations (banknote_id, locale, description)
           VALUES (last_insert_rowid(), ?, ?)`,
        ).bind(locale, description),
      );
    }
    const results = await env.DB.batch(statements); // one transaction
    return results[1].meta.last_row_id;
  } catch (error) {
    // Leave no orphan photos behind
    if (stored.length > 0) await env.PHOTOS.delete(stored).catch(() => {});
    throw error;
  }
}
