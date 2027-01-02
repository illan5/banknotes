import type { APIRoute } from "astro";
import { getBanknote } from "../../../lib/collection";
import { drawShareImage } from "../../../lib/share-image";
import { SITES } from "../../../lib/sites";

// Only published banknotes. Each photo is drawn once and then comes from the cache.
export const GET: APIRoute = async ({ params, url, locals }) => {
  const photoKey = (await getBanknote(locals.i18n.locale, params.id!))?.note.frontPhotoKey;
  if (!photoKey) return new Response(null, { status: 404 });

  const cache = await caches.open("share-images");
  const cacheKey = new URL(`/share-images/${photoKey}`, url.origin).href;
  const cached = await cache.match(cacheKey);
  if (cached) return new Response(cached.body, cached);
  try {
    const image = await drawShareImage(photoKey, url.origin);
    const response = new Response(await image.arrayBuffer(), {
      headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=86400" },
    });
    await cache.put(cacheKey, response.clone());
    return response;
  } catch (error) {
    console.error(`Share image failed: ${String(error).slice(0, 120)}`);
    return new Response(null, {
      status: 302,
      headers: { Location: new URL(SITES[locals.i18n.locale].shareImage, url.origin).href, "Cache-Control": "no-store" },
    });
  }
};
