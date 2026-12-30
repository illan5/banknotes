import type { APIRoute } from "astro";
import { getPendingPhoto } from "../../../../lib/friend-photos";
import { contentType } from "../../../../lib/photo-store";

// A photo or drawing waiting for approval, which only admins can see
export const GET: APIRoute = async ({ params, url }) => {
  const isOriginal = url.searchParams.get("kind") === "original";
  const photo = /^\d{1,9}$/.test(params.id!) ? await getPendingPhoto(Number(params.id), isOriginal) : null;
  if (!photo) return new Response(null, { status: 404 });
  return new Response(photo.body, { headers: { "Content-Type": contentType(photo.key) } });
};
