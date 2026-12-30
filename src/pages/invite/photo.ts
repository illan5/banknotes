import type { APIRoute } from "astro";
import { isTrustedOrigin } from "../../lib/access";
import { submitPhoto } from "../../lib/friend-photos";
import { findInvited, readToken } from "../../lib/invites";
import { readPhotoUpload } from "../../lib/photo-upload";

// The only place where somebody without an account can send something. It needs the
// token of a personal link, and nothing is public until an admin approves it.
const HEADERS = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const reply = (status: number) => new Response(null, { status, headers: HEADERS });

export const GET: APIRoute = async ({ request }) => {
  const token = readToken(request);
  const name = token && (await findInvited(token));
  return name ? Response.json({ name }, { headers: HEADERS }) : reply(404);
};

export const PUT: APIRoute = async ({ request, url }) => {
  if (!isTrustedOrigin(request, url.origin)) return reply(403);
  const token = readToken(request);
  // Checked before reading the photo, so strangers cannot make the server work
  if (!token || !(await findInvited(token))) return reply(404);
  const photo = await readPhotoUpload(request);
  if (typeof photo === "number") return reply(photo);
  const drawing = await submitPhoto(token, photo);
  if (drawing === false) return reply(404);
  if (drawing === null) return reply(204);
  // The link no longer works, so this is the only chance to see the drawing
  const type = drawing.extension === "webp" ? "image/webp" : "image/jpeg";
  return new Response(drawing.bytes, { headers: { ...HEADERS, "Content-Type": type } });
};
