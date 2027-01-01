import type { APIRoute } from "astro";
import { getOriginalPhoto } from "../../../../../../lib/admin";
import { getAnyBanknote } from "../../../../../../lib/collection";

// The full photo behind a crop, to crop it again. Private: it only exists under /admin.
export const GET: APIRoute = async ({ params }) => {
  const note = await getAnyBanknote(params.id!);
  const key = { front: note?.frontPhotoKey, back: note?.backPhotoKey }[params.side!];
  const photo = key ? await getOriginalPhoto(key) : null;
  if (!photo) return new Response(null, { status: 404 });
  return new Response(photo.body, {
    headers: { "Content-Type": photo.httpMetadata?.contentType ?? "image/webp" },
  });
};
