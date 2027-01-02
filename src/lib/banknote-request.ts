import { DEFAULT_LOCALE, getI18n } from "../i18n";
import { findUnknownCodes, type BanknoteChanges, type PhotoPair } from "./admin";
import { parseBanknote } from "./banknote-input";
import { getAnyBanknote } from "./collection";
import { MAX_PHOTO_BYTES, readImage } from "./images";

const MAX_BODY_BYTES = 4 * MAX_PHOTO_BYTES + 64 * 1024;

export interface BanknoteRequest extends BanknoteChanges {
  // What an admin answered about a banknote that was already there
  replaces: number | null;
  keepsBoth: boolean;
}

export const fail = (status: number, invalid: string[] = []) =>
  Response.json({ invalid }, { status });

// Asks what to do with a banknote that is already in the collection
export async function askToReplace(id: number): Promise<Response> {
  const note = await getAnyBanknote(String(id));
  if (!note) return fail(409); // deleted a moment ago
  const { formatCountry, formatDenomination } = getI18n(DEFAULT_LOCALE);
  const label = [formatDenomination(note.denomination, note.currencyCode), note.year, formatCountry(note.countryCode)];
  const duplicate = {
    id,
    label: label.filter(Boolean).join(" · "),
    photo: note.frontPhotoKey && `/photos/${note.frontPhotoKey}`,
  };
  return Response.json({ duplicate }, { status: 409 });
}

// null: not sent. "invalid": sent, but not a valid pair of images.
async function readPair(form: FormData, side: string): Promise<PhotoPair | null | "invalid"> {
  const files = [form.get(side), form.get(`${side}_original`)];
  if (files.every((file) => file === null)) return null;
  const [cropped, original] = await Promise.all(
    files.map((file) => (file instanceof File ? readImage(file) : null)),
  );
  return cropped && original ? { cropped, original } : "invalid";
}

// Reads and validates the banknote form. Returns the error response if anything is wrong.
export async function readBanknoteRequest(request: Request): Promise<BanknoteRequest | Response> {
  const length = Number(request.headers.get("Content-Length"));
  if (!(length > 0)) return fail(411);
  if (length > MAX_BODY_BYTES) return fail(413);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail(400);
  }

  const parsed = parseBanknote(form);
  if ("invalid" in parsed) return fail(422, parsed.invalid);
  const unknown = await findUnknownCodes(parsed.input);
  if (unknown.length > 0) return fail(422, unknown);

  const front = await readPair(form, "front");
  if (front === "invalid") return fail(422, ["front"]);
  const back = await readPair(form, "back");
  if (back === "invalid") return fail(422, ["back"]);
  const replaces = form.get("replaces");
  return {
    input: parsed.input,
    front,
    back,
    removeBack: form.get("remove_back") === "1",
    frontFromBack: form.get("front_from") === "back",
    backFromFront: form.get("back_from") === "front",
    keepsBoth: form.get("keep_both") === "1",
    replaces: typeof replaces === "string" && /^\d{1,9}$/.test(replaces) ? Number(replaces) : null,
  };
}
