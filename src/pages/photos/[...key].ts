import { env } from "cloudflare:workers";
import type { APIRoute } from "astro";

// The bucket is private: only keys under public/ are ever served
export const GET: APIRoute = async ({ params }) => {
  const key = params.key ?? "";
  if (!key.startsWith("public/")) return new Response(null, { status: 404 });

  const photo = await env.PHOTOS.get(key);
  if (!photo) return new Response(null, { status: 404 });

  return new Response(photo.body, {
    headers: {
      "Content-Type": key.endsWith(".jpg") ? "image/jpeg" : "image/webp",
      "Cache-Control": "public, max-age=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
      ETag: photo.httpEtag,
    },
  });
};
