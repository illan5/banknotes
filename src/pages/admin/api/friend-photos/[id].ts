import type { APIRoute } from "astro";
import { getPendingPhoto } from "../../../../lib/invites";

// The photo waiting for approval, which only admins can see
export const GET: APIRoute = async ({ params }) => {
  const photo = /^\d{1,9}$/.test(params.id!) ? await getPendingPhoto(Number(params.id)) : null;
  if (!photo) return new Response(null, { status: 404 });
  return new Response(photo.body, { headers: { "Content-Type": photo.type } });
};
