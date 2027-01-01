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

export async function findUnknownCodes(
  input: Pick<BanknoteInput, "countryCode" | "currencyCode">,
): Promise<("country" | "currency")[]> {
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

const photoKeys = (row: { front_photo_key: string | null; back_photo_key: string | null }) =>
  [row.front_photo_key, row.back_photo_key].filter((key) => key !== null);

// Deletes the crops and their originals. Only uploaded photos, never the local samples.
// A failure here only leaves an unused file, so it does not spoil the operation.
async function deletePhotos(publicKeys: string[]) {
  const keys = publicKeys
    .filter((key) => key.startsWith("public/banknotes/"))
    .flatMap((key) => {
      const original = key.replace(/^public/, "private").replace(/\.\w+$/, "");
      return [key, ...Object.keys(CONTENT_TYPES).map((extension) => `${original}.${extension}`)];
    });
  if (keys.length === 0) return;
  await env.PHOTOS.delete(keys).catch(() => console.error("Could not delete unused photos"));
}

// Stores the new photos and then runs the database work, or leaves no photos behind
async function withPhotos<T>(
  front: PhotoPair | null,
  back: PhotoPair | null,
  save: (frontKey: string | null, backKey: string | null) => Promise<T>,
): Promise<T> {
  const stored: string[] = [];
  try {
    const frontKey = front && (await storePhoto(front, stored));
    const backKey = back && (await storePhoto(back, stored));
    return await save(frontKey, backKey);
  } catch (error) {
    if (stored.length > 0) await env.PHOTOS.delete(stored).catch(() => {});
    throw error;
  }
}

// A friend is reused when the name matches, whatever the capitals
const FRIEND_ID = "(SELECT id FROM friends WHERE name = ?5 COLLATE NOCASE)";
const addFriend = (name: string | null) =>
  env.DB.prepare(
    `INSERT INTO friends (name) SELECT ?1
     WHERE ?1 IS NOT NULL AND NOT EXISTS (SELECT 1 FROM friends WHERE name = ?1 COLLATE NOCASE)`,
  ).bind(name);
const fields = (input: BanknoteInput) => [
  input.currencyCode,
  input.countryCode,
  input.denomination,
  input.year,
  input.friendName,
];

export function createBanknote(
  input: BanknoteInput,
  front: PhotoPair,
  back: PhotoPair | null,
): Promise<number> {
  return withPhotos(front, back, async (frontKey, backKey) => {
    const statements = [
      addFriend(input.friendName),
      env.DB.prepare(
        `INSERT INTO banknotes (currency_code, country_code, denomination, year, friend_id,
                                front_photo_key, back_photo_key, status, created_at, serial_number)
         VALUES (?1, ?2, ?3, ?4, ${FRIEND_ID}, ?6, ?7, ?8, ?9, ?10)`,
      ).bind(...fields(input), frontKey, backKey, input.status, new Date().toISOString(), input.serialNumber),
    ];
    if (input.description) {
      statements.push(
        env.DB.prepare(
          `INSERT INTO banknote_translations (banknote_id, locale, description)
           VALUES (last_insert_rowid(), ?, ?)`,
        ).bind(locale, input.description),
      );
    }
    const results = await env.DB.batch(statements); // one transaction
    return results[1].meta.last_row_id;
  });
}

export interface BanknoteChanges {
  input: BanknoteInput;
  front: PhotoPair | null;
  back: PhotoPair | null;
  removeBack: boolean;
}

const selectPhotos = (id: number) =>
  env.DB.prepare("SELECT front_photo_key, back_photo_key FROM banknotes WHERE id = ?").bind(id);
type PhotoRow = Parameters<typeof photoKeys>[0];

export async function updateBanknote(
  id: number,
  { input, front, back, removeBack }: BanknoteChanges,
): Promise<void> {
  const replaced = await withPhotos(front, back, async (frontKey, backKey) => {
    const statements = [
      selectPhotos(id),
      addFriend(input.friendName),
      env.DB.prepare(
        `UPDATE banknotes
         SET currency_code = ?1, country_code = ?2, denomination = ?3, year = ?4,
             friend_id = ${FRIEND_ID}, front_photo_key = coalesce(?6, front_photo_key),
             back_photo_key = CASE WHEN ?8 THEN ?7 ELSE coalesce(?7, back_photo_key) END,
             status = ?9, serial_number = ?11
         WHERE id = ?10`,
      ).bind(...fields(input), frontKey, backKey, removeBack ? 1 : 0, input.status, id, input.serialNumber),
      env.DB.prepare("DELETE FROM banknote_translations WHERE banknote_id = ? AND locale = ?").bind(
        id,
        locale,
      ),
    ];
    if (input.description) {
      statements.push(
        env.DB.prepare(
          "INSERT INTO banknote_translations (banknote_id, locale, description) VALUES (?, ?, ?)",
        ).bind(id, locale, input.description),
      );
    }
    statements.push(selectPhotos(id));
    const results = await env.DB.batch(statements); // one transaction
    const [before, after] = [results[0], results[results.length - 1]].map((result) =>
      (result.results as unknown as PhotoRow[]).flatMap(photoKeys),
    );
    if (results[2].meta.changes === 0) throw new Error("The banknote no longer exists");
    return before.filter((key) => !after.includes(key));
  });
  await deletePhotos(replaced);
}

export async function deleteBanknote(id: number): Promise<void> {
  const [photos] = await env.DB.batch([
    selectPhotos(id),
    env.DB.prepare("DELETE FROM banknote_translations WHERE banknote_id = ?").bind(id),
    env.DB.prepare("DELETE FROM banknotes WHERE id = ?").bind(id),
  ]);
  await deletePhotos((photos.results as unknown as PhotoRow[]).flatMap(photoKeys));
}
