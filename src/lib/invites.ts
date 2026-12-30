import { env } from "cloudflare:workers";
import type { ValidImage } from "./images";

const VALID_DAYS = 7;
const PENDING = "private/friends/";
const PUBLIC = "public/friends/";

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");

async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return base64url(new Uint8Array(digest));
}

// An unused file is harmless, so failing to delete one does not spoil the operation
export async function deletePhotos(...keys: (string | null | undefined)[]) {
  const existing = keys.filter((key) => typeof key === "string");
  if (existing.length === 0) return;
  await env.PHOTOS.delete(existing).catch(() => console.error("Could not delete unused photos"));
}

// Returns the token, which cannot be read again later. Any previous link stops working.
export async function createInvite(friendId: number): Promise<string | null> {
  const token = base64url(crypto.getRandomValues(new Uint8Array(32)));
  const expires = new Date(Date.now() + VALID_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const { meta } = await env.DB.prepare(
    "UPDATE friends SET invite_hash = ?, invite_expires_at = ? WHERE id = ?",
  )
    .bind(await hashToken(token), expires, friendId)
    .run();
  return meta.changes > 0 ? token : null;
}

export async function revokeInvite(friendId: number): Promise<void> {
  await env.DB.prepare(
    "UPDATE friends SET invite_hash = NULL, invite_expires_at = NULL WHERE id = ?",
  )
    .bind(friendId)
    .run();
}

// The token comes in a header, never in the URL, so it does not end up in any log
export function readToken(request: Request): string | null {
  const [, token] = request.headers.get("Authorization")?.match(/^Bearer ([\w-]{43})$/) ?? [];
  return token ?? null;
}

// The name of the friend, or null if the link is wrong, used or expired
export async function findInvited(token: string): Promise<string | null> {
  return env.DB.prepare("SELECT name FROM friends WHERE invite_hash = ? AND invite_expires_at > ?")
    .bind(await hashToken(token), new Date().toISOString())
    .first<string>("name");
}

// Uses up the link. False if it is no longer valid.
export async function submitPhoto(token: string, { bytes, extension }: ValidImage): Promise<boolean> {
  const hash = await hashToken(token);
  const key = `${PENDING}${crypto.randomUUID()}.${extension}`;
  await env.PHOTOS.put(key, bytes);
  try {
    const [previous, update] = await env.DB.batch([
      env.DB.prepare("SELECT pending_photo_key FROM friends WHERE invite_hash = ?").bind(hash),
      env.DB.prepare(
        `UPDATE friends SET pending_photo_key = ?, invite_hash = NULL, invite_expires_at = NULL
         WHERE invite_hash = ? AND invite_expires_at > ?`,
      ).bind(key, hash, new Date().toISOString()),
    ]);
    const isUsed = update.meta.changes > 0;
    const [row] = previous.results as { pending_photo_key: string | null }[];
    await deletePhotos(isUsed ? row?.pending_photo_key : key);
    return isUsed;
  } catch (error) {
    await deletePhotos(key);
    throw error;
  }
}

export async function getPendingPhoto(friendId: number) {
  const key = await env.DB.prepare("SELECT pending_photo_key FROM friends WHERE id = ?")
    .bind(friendId)
    .first<string>("pending_photo_key");
  const photo = key && (await env.PHOTOS.get(key));
  return photo ? { body: photo.body, type: contentType(photo.key) } : null;
}

const contentType = (key: string) => (key.endsWith(".jpg") ? "image/jpeg" : "image/webp");

// The key is the photo that the admin has seen: a newer one is never approved by mistake
export async function approvePhoto(friendId: number, key: string): Promise<boolean> {
  const photo = key.startsWith(PENDING) ? await env.PHOTOS.get(key) : null;
  if (!photo) return false;
  const publicKey = `${PUBLIC}${crypto.randomUUID()}.${key.split(".").pop()}`;
  await env.PHOTOS.put(publicKey, await photo.arrayBuffer(), {
    httpMetadata: { contentType: contentType(key) },
  });
  const [previous, update] = await env.DB.batch([
    env.DB.prepare("SELECT photo_key FROM friends WHERE id = ?").bind(friendId),
    env.DB.prepare(
      `UPDATE friends SET photo_key = ?, pending_photo_key = NULL
       WHERE id = ? AND pending_photo_key = ?`,
    ).bind(publicKey, friendId, key),
  ]);
  const isApproved = update.meta.changes > 0;
  const [row] = previous.results as { photo_key: string | null }[];
  if (isApproved) await deletePhotos(key, row?.photo_key);
  else await deletePhotos(publicKey);
  return isApproved;
}

export async function rejectPhoto(friendId: number, key: string): Promise<boolean> {
  const { meta } = await env.DB.prepare(
    "UPDATE friends SET pending_photo_key = NULL WHERE id = ? AND pending_photo_key = ?",
  )
    .bind(friendId, key)
    .run();
  if (meta.changes > 0) await deletePhotos(key);
  return meta.changes > 0;
}

export async function removePhoto(friendId: number): Promise<void> {
  const [previous] = await env.DB.batch([
    env.DB.prepare("SELECT photo_key FROM friends WHERE id = ?").bind(friendId),
    env.DB.prepare("UPDATE friends SET photo_key = NULL WHERE id = ?").bind(friendId),
  ]);
  await deletePhotos((previous.results as { photo_key: string | null }[])[0]?.photo_key);
}
