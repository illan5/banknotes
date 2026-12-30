import type { APIRoute } from "astro";
import { contentType } from "../../../lib/photo-store";
import { readPhotoUpload } from "../../../lib/photo-upload";
import {
  deletePortrait,
  getPrivatePortrait,
  publishPortrait,
  redrawPortrait,
  savePortrait,
} from "../../../lib/portrait";

const reply = (status: number) => new Response(null, { status });

// The original or the drawing, which only admins can see until one is published
export const GET: APIRoute = async ({ url }) => {
  const kind = url.searchParams.get("kind");
  const photo = kind === "original" || kind === "drawing" ? await getPrivatePortrait(kind) : null;
  if (!photo) return reply(404);
  return new Response(photo.body, { headers: { "Content-Type": contentType(photo.key) } });
};

export const PUT: APIRoute = async ({ request }) => {
  const photo = await readPhotoUpload(request);
  if (typeof photo === "number") return reply(photo);
  await savePortrait(photo);
  return reply(204);
};

export const POST: APIRoute = async ({ url }) => {
  const action = url.searchParams.get("action");
  if (action === "redraw") return reply((await redrawPortrait()) ? 204 : 502);
  if (action === "original" || action === "drawing") {
    return reply((await publishPortrait(action)) ? 204 : 404);
  }
  return reply(422);
};

export const DELETE: APIRoute = async () => {
  await deletePortrait();
  return reply(204);
};
