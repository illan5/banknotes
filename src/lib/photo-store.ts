import { env } from "cloudflare:workers";
import { cleanImage, type ValidImage } from "./images";

const CONTENT_TYPES = { webp: "image/webp", jpg: "image/jpeg" };

export const contentType = (key: string) => (key.endsWith(".jpg") ? CONTENT_TYPES.jpg : CONTENT_TYPES.webp);

// Stores a photo under a new name, because public photos are cached forever
export async function putPhoto(prefix: string, { bytes, extension }: ValidImage): Promise<string> {
  const key = `${prefix}${crypto.randomUUID()}.${extension}`;
  await env.PHOTOS.put(key, bytes, { httpMetadata: { contentType: CONTENT_TYPES[extension] } });
  return key;
}

export async function getPhoto(key: string | null | undefined): Promise<ValidImage | null> {
  const photo = key ? await env.PHOTOS.get(key) : null;
  return photo && cleanImage(new Uint8Array(await photo.arrayBuffer()));
}

// An unused file is harmless, so failing to delete one does not spoil the operation
export async function deletePhotos(...keys: (string | null | undefined)[]) {
  const existing = keys.filter((key) => typeof key === "string");
  if (existing.length === 0) return;
  await env.PHOTOS.delete(existing).catch(() => console.error("Could not delete unused photos"));
}
