import type { Locale } from "../i18n";

// Validation of the banknote form. Everything that arrives is untrusted.

export interface BanknoteInput {
  countryCode: string;
  currencyCode: string;
  denomination: number;
  year: number | null;
  serialNumber: string | null;
  friendName: string | null;
  descriptions: Record<Locale, string | null>;
  status: "draft" | "published";
}

export type FieldName = "country" | "currency" | "denomination" | "year" | "serial" | "friend" | "description" | "description_en" | "status";

export const MAX_FRIEND_NAME = 60;
export const MAX_SERIAL = 30;
export const MAX_DESCRIPTION = 1000;
export const MIN_YEAR = 1600;

// The name in its clean form, or null if it is empty or not valid
export function parseFriendName(value: string): string | null {
  const name = value.normalize("NFC").trim().replace(/\s+/g, " ");
  return name && name.length <= MAX_FRIEND_NAME && !/[\p{Cc}<>]/u.test(name) ? name : null;
}

export function parseBanknote(
  form: FormData,
  currentYear = new Date().getUTCFullYear(),
): { input: BanknoteInput } | { invalid: FieldName[] } {
  const text = (name: FieldName) => {
    const value = form.get(name);
    return typeof value === "string" ? value.normalize("NFC").trim() : "";
  };
  const invalid: FieldName[] = [];
  const check = (name: FieldName, isValid: boolean) => {
    if (!isValid) invalid.push(name);
  };

  const countryCode = text("country");
  check("country", /^[A-Z]{2}$/.test(countryCode));
  const currencyCode = text("currency");
  check("currency", /^[A-Z]{3}$/.test(currencyCode));

  const amount = text("denomination").replace(",", ".");
  const denomination = Number(amount);
  check("denomination", /^\d{1,15}(\.\d{1,3})?$/.test(amount) && denomination > 0);

  const yearText = text("year");
  const year = yearText ? Number(yearText) : null;
  check("year", !yearText || (/^\d{4}$/.test(yearText) && year! >= MIN_YEAR && year! <= currentYear + 1));

  // Some countries print letters or digits of their own alphabet. A number copied from the site
  // brings invisible direction marks.
  const serialNumber = text("serial").replace(/\p{Cf}/gu, "").replace(/\s+/g, " ").trim();
  check("serial", serialNumber.length <= MAX_SERIAL && /^[\p{L}\p{M}\p{N} ./*-]*$/u.test(serialNumber));

  const friendName = parseFriendName(text("friend"));
  check("friend", friendName !== null || !text("friend"));
  const description = text("description");
  check("description", description.length <= MAX_DESCRIPTION);
  const descriptionEn = text("description_en");
  check("description_en", descriptionEn.length <= MAX_DESCRIPTION);
  const status = text("status");
  check("status", status === "draft" || status === "published");

  if (invalid.length > 0) return { invalid };
  return {
    input: {
      countryCode,
      currencyCode,
      denomination,
      year,
      serialNumber: serialNumber || null,
      friendName,
      descriptions: { es: description || null, en: descriptionEn || null },
      status: status as BanknoteInput["status"],
    },
  };
}
