import { env } from "cloudflare:workers";
import { drawPortrait } from "./drawing";
import type { ValidImage } from "./images";
import { hashToken } from "./invites";
import { deletePhotos, getPhoto, putPhoto } from "./photo-store";

const PRIVATE = "private/friends/";
const PUBLIC = "public/friends/";

interface PhotoRow {
  photo_key: string | null; // public copy of the original or of the drawing
  shows_original: number;
  original_key: string | null;
  drawing_key: string | null;
  pending_photo_key: string | null; // original waiting for approval
  pending_drawing_key: string | null;
}
const COLUMNS =
  "photo_key, shows_original, original_key, drawing_key, pending_photo_key, pending_drawing_key";

const findPhotos = (friendId: number) =>
  env.DB.prepare(`SELECT ${COLUMNS} FROM friends WHERE id = ?`).bind(friendId).first<PhotoRow>();

// Uses up the link and turns the photo into a drawing. False if the link is not valid any more,
// null if the photo is saved but there is no drawing: an admin can try again later.
export async function submitPhoto(token: string, photo: ValidImage): Promise<ValidImage | null | false> {
  const hash = await hashToken(token);
  const key = await putPhoto(PRIVATE, photo);
  let replaced: PhotoRow | undefined;
  try {
    const [previous, update] = await env.DB.batch([
      env.DB.prepare(`SELECT ${COLUMNS} FROM friends WHERE invite_hash = ?`).bind(hash),
      env.DB.prepare(
        `UPDATE friends SET pending_photo_key = ?, pending_drawing_key = NULL,
                            invite_hash = NULL, invite_expires_at = NULL
         WHERE invite_hash = ? AND invite_expires_at > ?`,
      ).bind(key, hash, new Date().toISOString()),
    ]);
    if (update.meta.changes === 0) {
      await deletePhotos(key);
      return false;
    }
    [replaced] = previous.results as unknown as PhotoRow[];
  } catch (error) {
    await deletePhotos(key);
    throw error;
  }
  await deletePhotos(replaced?.pending_photo_key, replaced?.pending_drawing_key);
  // Only after using up the link, so it pays for one drawing at most
  return drawPending(key, photo);
}

async function drawPending(originalKey: string, photo: ValidImage): Promise<ValidImage | null> {
  const drawing = await drawPortrait(photo);
  if (!drawing) return null;
  const drawingKey = await putPhoto(PRIVATE, drawing);
  const [previous, update] = await env.DB.batch([
    env.DB.prepare("SELECT pending_drawing_key FROM friends WHERE pending_photo_key = ?").bind(originalKey),
    env.DB.prepare("UPDATE friends SET pending_drawing_key = ? WHERE pending_photo_key = ?").bind(
      drawingKey,
      originalKey,
    ),
  ]);
  if (update.meta.changes === 0) await deletePhotos(drawingKey); // approved or rejected meanwhile
  else await deletePhotos((previous.results as { pending_drawing_key: string | null }[])[0]?.pending_drawing_key);
  return drawing;
}

export async function getPendingPhoto(friendId: number, isOriginal: boolean) {
  const row = await findPhotos(friendId);
  const key = isOriginal ? row?.pending_photo_key : row?.pending_drawing_key;
  return key ? env.PHOTOS.get(key) : null;
}

// Copies a private photo to a public one. False if the row has changed since it was read.
async function publish(
  friendId: number,
  row: PhotoRow,
  photos: { original: string | null; drawing: string | null },
  isOriginal: boolean,
  isPending: boolean,
): Promise<boolean> {
  const photo = await getPhoto(isOriginal ? photos.original : photos.drawing);
  if (!photo) return false;
  const publicKey = await putPhoto(PUBLIC, photo);
  const pending = isPending ? ", pending_photo_key = NULL, pending_drawing_key = NULL" : "";
  const { meta } = await env.DB.prepare(
    `UPDATE friends SET photo_key = ?, shows_original = ?, original_key = ?, drawing_key = ?${pending}
     WHERE id = ? AND photo_key IS ? AND pending_photo_key IS ?`,
  )
    .bind(
      publicKey,
      isOriginal ? 1 : 0,
      photos.original,
      photos.drawing,
      friendId,
      row.photo_key,
      row.pending_photo_key,
    )
    .run();
  if (meta.changes === 0) {
    await deletePhotos(publicKey);
    return false;
  }
  const kept = [photos.original, photos.drawing];
  await deletePhotos(row.photo_key, ...[row.original_key, row.drawing_key].filter((key) => !kept.includes(key)));
  return true;
}

// The key is the photo that the admin has seen: a newer one is never approved by mistake
export async function approvePhoto(friendId: number, key: string, isOriginal: boolean): Promise<boolean> {
  const row = await findPhotos(friendId);
  if (!row?.pending_photo_key || row.pending_photo_key !== key) return false;
  const photos = { original: row.pending_photo_key, drawing: row.pending_drawing_key };
  return publish(friendId, row, photos, isOriginal, true);
}

export async function rejectPhoto(friendId: number, key: string): Promise<boolean> {
  const row = await findPhotos(friendId);
  const { meta } = await env.DB.prepare(
    `UPDATE friends SET pending_photo_key = NULL, pending_drawing_key = NULL
     WHERE id = ? AND pending_photo_key = ?`,
  )
    .bind(friendId, key)
    .run();
  if (meta.changes > 0) await deletePhotos(key, row?.pending_drawing_key);
  return meta.changes > 0;
}

export async function redrawPending(friendId: number, key: string): Promise<boolean> {
  const row = await findPhotos(friendId);
  if (row?.pending_photo_key !== key) return false;
  const photo = await getPhoto(key);
  return photo !== null && (await drawPending(key, photo)) !== null;
}

// Shows the other version of a published photo. Both were seen by the admin who approved it.
export async function changePublished(friendId: number, isOriginal: boolean): Promise<boolean> {
  const row = await findPhotos(friendId);
  if (!row?.photo_key) return false;
  return publish(friendId, row, { original: row.original_key, drawing: row.drawing_key }, isOriginal, false);
}

// Draws a published photo again. The result waits for approval like a new photo, because
// nothing made by AI is published before somebody sees it.
export async function redrawPublished(friendId: number): Promise<boolean> {
  const row = await findPhotos(friendId);
  if (!row || row.pending_photo_key) return false;
  // Photos published before there were drawings only have the public copy
  const photo = await getPhoto(row.original_key ?? (row.shows_original ? row.photo_key : null));
  const drawing = photo && (await drawPortrait(photo));
  if (!drawing) return false;
  const keys = [await putPhoto(PRIVATE, photo), await putPhoto(PRIVATE, drawing)];
  const { meta } = await env.DB.prepare(
    `UPDATE friends SET pending_photo_key = ?, pending_drawing_key = ?
     WHERE id = ? AND pending_photo_key IS NULL AND photo_key IS ?`,
  )
    .bind(...keys, friendId, row.photo_key)
    .run();
  if (meta.changes === 0) await deletePhotos(...keys);
  return meta.changes > 0;
}

export async function removePhoto(friendId: number): Promise<void> {
  const row = await findPhotos(friendId);
  await env.DB.prepare(
    `UPDATE friends SET photo_key = NULL, original_key = NULL, drawing_key = NULL, shows_original = 0
     WHERE id = ?`,
  )
    .bind(friendId)
    .run();
  await deletePhotos(row?.photo_key, row?.original_key, row?.drawing_key);
}
