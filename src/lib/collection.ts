import { env } from "cloudflare:workers";
import { getPortrait } from "./portrait";
import { DEFAULT_LOCALE, type Locale } from "../i18n";

export interface Friend {
  id: number;
  name: string; // the display name on public pages, the full name in the admin panel
}

export interface Banknote {
  id: number;
  currencyCode: string;
  countryCode: string;
  denomination: number;
  year: number | null;
  serialNumber: string | null;
  friend: Friend | null;
  frontPhotoKey: string | null;
  backPhotoKey: string | null;
  descriptions: Record<Locale, string | null>;
  isDraft: boolean;
  createdAt: string | null; // when it was added to the collection
  euros: number | null;
}

export interface CurrencyGroup {
  code: string;
  name: string;
  isActive: boolean;
  banknotes: Banknote[];
  euros: number | null;
}

interface Row {
  id: number;
  currency_code: string;
  country_code: string;
  denomination: number;
  year: number | null;
  serial_number: string | null;
  friend_id: number | null;
  friend_name: string | null;
  front_photo_key: string | null;
  back_photo_key: string | null;
  description_es: string | null;
  description_en: string | null;
  status: "draft" | "published";
  created_at: string | null;
  is_active: number;
  name: string | null;
  units_per_eur: number | null;
}

const selectBanknotes = (friendName: string) => `
  SELECT b.id, b.currency_code, b.country_code, b.denomination, b.year, b.serial_number, b.friend_id,
         ${friendName} AS friend_name, b.front_photo_key, b.back_photo_key,
         des.description AS description_es, den.description AS description_en,
         b.status, b.created_at, c.is_active, ct.name, r.units_per_eur
  FROM banknotes b
  JOIN currencies c ON c.code = b.currency_code
  LEFT JOIN friends f ON f.id = b.friend_id
  LEFT JOIN currency_translations ct ON ct.currency_code = c.code AND ct.locale = ?1
  LEFT JOIN banknote_translations des ON des.banknote_id = b.id AND des.locale = 'es'
  LEFT JOIN banknote_translations den ON den.banknote_id = b.id AND den.locale = 'en'
  LEFT JOIN exchange_rates r ON r.currency_code = c.code`;
// The full name of a friend is private: only the admin queries may read it
const PUBLISHED_BANKNOTES = `${selectBanknotes("coalesce(f.display_name, f.name)")} WHERE b.status = 'published'`;
const ADMIN_BANKNOTES = selectBanknotes("f.name");
// Banknotes from before the date was recorded go last
const NEWEST_FIRST = "ORDER BY b.created_at DESC, b.id DESC";

const RATE_DATE = "SELECT max(rate_date) AS date FROM exchange_rates WHERE is_fixed = 0";

const roundCents = (value: number) => Math.round(value * 100) / 100;

// Banknotes without a rate are left out; null when none has one
export function sumEuros(values: (number | null)[]): number | null {
  const known = values.filter((value) => value !== null);
  return known.length ? roundCents(known.reduce((a, b) => a + b, 0)) : null;
}

const toBanknote = (row: Row): Banknote => ({
  id: row.id,
  currencyCode: row.currency_code,
  countryCode: row.country_code,
  denomination: row.denomination,
  year: row.year,
  serialNumber: row.serial_number,
  friend:
    row.friend_id !== null && row.friend_name !== null
      ? { id: row.friend_id, name: row.friend_name }
      : null,
  frontPhotoKey: row.front_photo_key,
  backPhotoKey: row.back_photo_key,
  descriptions: { es: row.description_es, en: row.description_en },
  isDraft: row.status !== "published",
  createdAt: row.created_at,
  euros: row.units_per_eur ? roundCents(row.denomination / row.units_per_eur) : null,
});

// The one that started the collection
export function findFirstBanknote(groups: CurrencyGroup[]): Banknote | undefined {
  const dated = groups.flatMap((group) => group.banknotes).filter((note) => note.createdAt);
  return dated.length > 0 ? dated.reduce((a, b) => (b.createdAt! < a.createdAt! ? b : a)) : undefined;
}

function groupByCurrency(rows: Row[]): CurrencyGroup[] {
  const groups = new Map<string, CurrencyGroup>();
  for (const row of rows) {
    let group = groups.get(row.currency_code);
    if (!group) {
      group = {
        code: row.currency_code,
        name: row.name ?? row.currency_code,
        isActive: row.is_active === 1,
        banknotes: [],
        euros: null,
      };
      groups.set(row.currency_code, group);
    }
    group.banknotes.push(toBanknote(row));
  }
  for (const group of groups.values()) {
    group.euros = sumEuros(group.banknotes.map((note) => note.euros));
  }
  return [...groups.values()];
}

export async function getCollection(locale: Locale) {
  const [banknotes, rate, active] = await env.DB.batch([
    env.DB.prepare(`${PUBLISHED_BANKNOTES} ${NEWEST_FIRST}`).bind(locale),
    env.DB.prepare(RATE_DATE),
    env.DB.prepare("SELECT count(*) AS total FROM currencies WHERE is_active = 1"),
  ]);
  return {
    groups: groupByCurrency(banknotes.results as unknown as Row[]),
    rateDate: (rate.results[0] as { date: string | null }).date,
    activeCurrencies: (active.results[0] as { total: number }).total,
  };
}

async function findGroup(locale: Locale, condition: string, value: string | number) {
  const [banknotes, rate] = await env.DB.batch([
    env.DB.prepare(`${PUBLISHED_BANKNOTES} AND ${condition} ${NEWEST_FIRST}`).bind(locale, value),
    env.DB.prepare(RATE_DATE),
  ]);
  const [group] = groupByCurrency(banknotes.results as unknown as Row[]);
  return group && { group, rateDate: (rate.results[0] as { date: string | null }).date };
}

export async function getCurrencyGroup(locale: Locale, code: string) {
  if (!/^[A-Z]{3}$/.test(code)) return undefined;
  return findGroup(locale, "b.currency_code = ?2", code);
}

// The banknote together with the rest of its currency group
export async function getBanknote(locale: Locale, id: string) {
  if (!/^\d{1,9}$/.test(id)) return undefined;
  const found = await findGroup(
    locale,
    "b.currency_code = (SELECT currency_code FROM banknotes WHERE id = ?2)",
    Number(id),
  );
  const note = found?.group.banknotes.find((candidate) => candidate.id === Number(id));
  return found && note && { ...found, note };
}

export interface Currency {
  code: string;
  name: string;
  countryNames: string;
  countryCodes: string[];
  isActive: boolean;
  group: CurrencyGroup | undefined;
}

// Every active currency, plus the historical ones in the collection
export async function getCurrencies(locale: Locale) {
  const [currencies, collection] = await Promise.all([
    env.DB.prepare(
      `SELECT c.code, c.is_active, t.name, t.countries,
              (SELECT group_concat(country_code, ' ') FROM
                (SELECT country_code FROM currency_countries
                 WHERE currency_code = c.code ORDER BY position)) AS country_codes
       FROM currencies c
       LEFT JOIN currency_translations t ON t.currency_code = c.code AND t.locale = ?
       ORDER BY c.is_active DESC, c.code`,
    )
      .bind(locale)
      .all<{
        code: string;
        is_active: number;
        name: string | null;
        countries: string | null;
        country_codes: string | null;
      }>(),
    getCollection(locale),
  ]);
  const groups = new Map(collection.groups.map((group) => [group.code, group]));
  return {
    ...collection,
    currencies: currencies.results
      .map(
        (row): Currency => ({
          code: row.code,
          name: row.name ?? row.code,
          countryNames: row.countries ?? "",
          countryCodes: row.country_codes?.split(" ") ?? [],
          isActive: row.is_active === 1,
          group: groups.get(row.code),
        }),
      )
      .filter((currency) => currency.isActive || currency.group),
  };
}

// Friends with at least one published banknote, the most generous first
export async function getFriends(locale: Locale) {
  const [{ groups, rateDate }, photos, portrait] = await Promise.all([
    getCollection(locale),
    env.DB.prepare(
      "SELECT id, photo_key, shows_original, is_owner FROM friends WHERE photo_key IS NOT NULL OR is_owner = 1",
    ).all<{ id: number; photo_key: string | null; shows_original: number; is_owner: number }>(),
    getPortrait(),
  ]);
  const findPhoto = (row?: (typeof photos.results)[number]) => {
    if (row?.is_owner) return portrait ?? undefined;
    return row?.photo_key ? { url: `/photos/${row.photo_key}`, isDrawing: row.shows_original === 0 } : undefined;
  };
  const photoRows = new Map(photos.results.map((row) => [row.id, row]));
  const friends = new Map<number, Friend & { photo?: { url: string; isDrawing: boolean }; banknotes: Banknote[] }>();
  for (const note of groups.flatMap((group) => group.banknotes)) {
    if (!note.friend) continue;
    const friend = friends.get(note.friend.id) ?? {
      ...note.friend,
      photo: findPhoto(photoRows.get(note.friend.id)),
      banknotes: [],
    };
    friend.banknotes.push(note);
    friends.set(friend.id, friend);
  }
  return {
    friends: [...friends.values()].sort(
      (a, b) => b.banknotes.length - a.banknotes.length || a.name.localeCompare(b.name, locale),
    ),
    rateDate,
  };
}

// The public photo of one friend
export async function getFriendPhoto(id: number): Promise<{ url: string; isDrawing: boolean } | null> {
  const row = await env.DB.prepare("SELECT photo_key, shows_original FROM friends WHERE id = ?")
    .bind(id)
    .first<{ photo_key: string | null; shows_original: number }>();
  return row?.photo_key ? { url: `/photos/${row.photo_key}`, isDrawing: row.shows_original === 0 } : null;
}

// One banknote opens its own page, several open the page of the currency
export const groupUrl = ({ code, banknotes }: CurrencyGroup) =>
  banknotes.length === 1 ? `/banknotes/${banknotes[0].id}` : `/currencies/${code}`;

// Admin only: drafts included
export async function getAnyBanknote(id: string): Promise<Banknote | undefined> {
  if (!/^\d{1,9}$/.test(id)) return undefined;
  const row = await env.DB.prepare(`${ADMIN_BANKNOTES} WHERE b.id = ?2`)
    .bind(DEFAULT_LOCALE, Number(id))
    .first<Row>();
  return row ? toBanknote(row) : undefined;
}

// Admin only: drafts included, the newest first
export async function getAllBanknotes(): Promise<Banknote[]> {
  const { results } = await env.DB.prepare(`${ADMIN_BANKNOTES} ${NEWEST_FIRST}`)
    .bind(DEFAULT_LOCALE)
    .all<Row>();
  return results.map(toBanknote);
}
