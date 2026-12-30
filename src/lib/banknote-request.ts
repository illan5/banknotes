import { findUnknownCodes, type PhotoPair } from "./admin";
import { parseBanknote, type BanknoteInput } from "./banknote-input";
import { MAX_PHOTO_BYTES, readImage } from "./images";

const MAX_BODY_BYTES = 4 * MAX_PHOTO_BYTES + 64 * 1024;

export interface BanknoteRequest {
  input: BanknoteInput;
  front: PhotoPair | null;
  back: PhotoPair | null;
  removeBack: boolean;
}

export const fail = (status: number, invalid: string[] = []) =>
  Response.json({ invalid }, { status });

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
  return { input: parsed.input, front, back, removeBack: form.get("remove_back") === "1" };
}
