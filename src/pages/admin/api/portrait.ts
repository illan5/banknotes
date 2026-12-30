import type { APIRoute } from "astro";
import { MAX_PHOTO_BYTES, readImage } from "../../../lib/images";
import { deletePortrait, savePortrait } from "../../../lib/portrait";

const fail = (status: number) => new Response(null, { status });

export const PUT: APIRoute = async ({ request }) => {
  const length = Number(request.headers.get("Content-Length"));
  if (!(length > 0)) return fail(411);
  if (length > MAX_PHOTO_BYTES + 64 * 1024) return fail(413);

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("photo");
  } catch {
    return fail(400);
  }
  const photo = file instanceof File ? await readImage(file) : null;
  if (!photo) return fail(422);
  await savePortrait(photo);
  return fail(204);
};

export const DELETE: APIRoute = async () => {
  await deletePortrait();
  return new Response(null, { status: 204 });
};
