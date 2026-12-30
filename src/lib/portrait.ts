import { env } from "cloudflare:workers";
import type { ValidImage } from "./images";

// Lola's photo is the only object under this prefix. Each upload gets a new name,
// because photos are cached forever.
const PREFIX = "public/portrait/";

async function listPortraits() {
  const { objects } = await env.PHOTOS.list({ prefix: PREFIX });
  return objects.sort((a, b) => b.uploaded.getTime() - a.uploaded.getTime()).map(({ key }) => key);
}

// Null while there is no photo: the page shows the drawing instead
export async function getPortraitUrl(): Promise<string | null> {
  const [key] = await listPortraits();
  return key ? `/photos/${key}` : null;
}

export async function savePortrait({ bytes, extension }: ValidImage): Promise<void> {
  const old = await listPortraits();
  await env.PHOTOS.put(`${PREFIX}${crypto.randomUUID()}.${extension}`, bytes, {
    httpMetadata: { contentType: extension === "webp" ? "image/webp" : "image/jpeg" },
  });
  if (old.length > 0) await env.PHOTOS.delete(old);
}

export async function deletePortrait(): Promise<void> {
  const keys = await listPortraits();
  if (keys.length > 0) await env.PHOTOS.delete(keys);
}
