import type { APIRoute } from "astro";
import { readPhotoUpload } from "../../../lib/photo-upload";
import { deletePortrait, savePortrait } from "../../../lib/portrait";

export const PUT: APIRoute = async ({ request }) => {
  const photo = await readPhotoUpload(request);
  if (typeof photo === "number") return new Response(null, { status: photo });
  await savePortrait(photo);
  return new Response(null, { status: 204 });
};

export const DELETE: APIRoute = async () => {
  await deletePortrait();
  return new Response(null, { status: 204 });
};
