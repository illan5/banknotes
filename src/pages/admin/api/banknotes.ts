import type { APIRoute } from "astro";
import { createBanknote, findUnknownCodes, type PhotoPair } from "../../../lib/admin";
import { parseBanknote } from "../../../lib/banknote-input";
import { MAX_PHOTO_BYTES, readImage } from "../../../lib/images";

const MAX_BODY_BYTES = 4 * MAX_PHOTO_BYTES + 64 * 1024;

const fail = (status: number, invalid: string[] = []) => Response.json({ invalid }, { status });

// undefined: not sent. null: sent, but not a valid pair of images.
async function readPair(form: FormData, side: string): Promise<PhotoPair | null | undefined> {
  const files = [form.get(side), form.get(`${side}_original`)];
  if (files.every((file) => file === null)) return undefined;
  const [cropped, original] = await Promise.all(
    files.map((file) => (file instanceof File ? readImage(file) : null)),
  );
  return cropped && original ? { cropped, original } : null;
}

export const POST: APIRoute = async ({ request }) => {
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
  const back = await readPair(form, "back");
  if (!front) return fail(422, ["front"]);
  if (back === null) return fail(422, ["back"]);

  const id = await createBanknote(parsed.input, front, back ?? null);
  return Response.json({ id }, { status: 201 });
};
