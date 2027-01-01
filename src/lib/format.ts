import { locale } from "../i18n";

const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
const euros = new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" });
const list = new Intl.ListFormat(locale);
const dateTime = new Intl.DateTimeFormat(locale, {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Europe/Madrid",
});
const longDate = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" });

// 10000 -> "10 000", with a non-breaking space
export const formatNumber = (value: number) =>
  number
    .formatToParts(value)
    .map((part) => (part.type === "group" ? "\u00a0" : part.value))
    .join("");

export const formatEuros = (value: number) => euros.format(value);
export const formatList = (items: string[]) => list.format(items);
export const formatDate = (isoDate: string) => longDate.format(new Date(`${isoDate}T00:00:00Z`));

export const formatDateTime = (isoDateTime: string) => dateTime.format(new Date(isoDateTime));

// 10000, "CRC" -> "10 000 colones costarricenses"
export function formatDenomination(amount: number, currencyCode: string): string {
  const unit = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: currencyCode,
    currencyDisplay: "name",
  })
    .formatToParts(amount)
    .find((part) => part.type === "currency")?.value;
  return `${formatNumber(amount)} ${unit ?? currencyCode}`;
}

// Left to right as printed, also with Arabic letters, which browsers would put in another order
export const formatSerial = (serial: string) => `\u202d${serial}\u202c`;

const regions = new Intl.DisplayNames(locale, { type: "region" });
export const formatCountry = (code: string) => regions.of(code) ?? code;
