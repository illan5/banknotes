// Validation of the banknote form. Everything that arrives is untrusted.

export interface BanknoteInput {
  countryCode: string;
  currencyCode: string;
  denomination: number;
  year: number | null;
  friendName: string | null;
  description: string | null;
  status: "draft" | "published";
}

export type FieldName = "country" | "currency" | "denomination" | "year" | "friend" | "description" | "status";

export const MAX_FRIEND_NAME = 60;
export const MAX_DESCRIPTION = 1000;
export const MIN_YEAR = 1600;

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

  const friendName = text("friend").replace(/\s+/g, " ");
  check("friend", friendName.length <= MAX_FRIEND_NAME && !/[\p{Cc}<>]/u.test(friendName));
  const description = text("description");
  check("description", description.length <= MAX_DESCRIPTION);
  const status = text("status");
  check("status", status === "draft" || status === "published");

  if (invalid.length > 0) return { invalid };
  return {
    input: {
      countryCode,
      currencyCode,
      denomination,
      year,
      friendName: friendName || null,
      description: description || null,
      status: status as BanknoteInput["status"],
    },
  };
}
