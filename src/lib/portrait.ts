import { env } from "cloudflare:workers";
import { drawPortrait } from "./drawing";
import type { ValidImage } from "./images";
import { deletePhotos, getPhoto, putPhoto } from "./photo-store";

// Lola's photo. There is no table for a single photo: the names say what each file is.
// `private/portrait/` has the original and its drawing. An admin chooses which one is copied,
// with the same name, to `public/portrait/`.
const PRIVATE = "private/portrait/";
const PUBLIC = "public/portrait/";
export type PortraitKind = "original" | "drawing";

async function list(prefix: string): Promise<string[]> {
  const { objects } = await env.PHOTOS.list({ prefix });
  return objects.sort((a, b) => b.uploaded.getTime() - a.uploaded.getTime()).map(({ key }) => key);
}

const findPrivate = async (kind: PortraitKind): Promise<string | undefined> =>
  (await list(`${PRIVATE}${kind}-`))[0];

// Null while there is no photo: the page shows the placeholder drawing instead
export async function getPortrait(): Promise<{ url: string; isDrawing: boolean } | null> {
  const [key] = await list(PUBLIC);
  return key ? { url: `/photos/${key}`, isDrawing: key.startsWith(`${PUBLIC}drawing-`) } : null;
}

// What an admin can choose from
export async function getPortraitChoices() {
  const [published, drawing, original] = await Promise.all([
    list(PUBLIC),
    findPrivate("drawing"),
    findPrivate("original"),
  ]);
  const describe = (kind: PortraitKind, key?: string) =>
    key ? [{ kind, version: key.slice(-12), isPublic: published[0] === key.replace(PRIVATE, PUBLIC) }] : [];
  return [...describe("drawing", drawing), ...describe("original", original)];
}

export async function getPrivatePortrait(kind: PortraitKind) {
  const key = await findPrivate(kind);
  return key ? env.PHOTOS.get(key) : null;
}

// Nothing changes in public until an admin publishes one of the two
export async function savePortrait(photo: ValidImage): Promise<void> {
  const old = await list(PRIVATE);
  await putPhoto(`${PRIVATE}original-`, photo);
  await deletePhotos(...old);
  await redrawPortrait();
}

export async function redrawPortrait(): Promise<boolean> {
  const original = await getPhoto(await findPrivate("original"));
  const drawing = original && (await drawPortrait(original));
  if (!drawing) return false;
  const old = await list(`${PRIVATE}drawing-`);
  await putPhoto(`${PRIVATE}drawing-`, drawing);
  await deletePhotos(...old);
  return true;
}

export async function publishPortrait(kind: PortraitKind): Promise<boolean> {
  const key = await findPrivate(kind);
  const photo = key && (await env.PHOTOS.get(key));
  if (!photo) return false;
  const publicKey = key.replace(PRIVATE, PUBLIC);
  const old = await list(PUBLIC);
  await env.PHOTOS.put(publicKey, await photo.arrayBuffer(), { httpMetadata: photo.httpMetadata });
  await deletePhotos(...old.filter((other) => other !== publicKey));
  return true;
}

export async function deletePortrait(): Promise<void> {
  await deletePhotos(...(await list(PUBLIC)), ...(await list(PRIVATE)));
}
