import { env } from "cloudflare:workers";
import { locale } from "../i18n";
import type { Friend } from "./collection";
import { deletePhotos } from "./photo-store";

export interface FriendSummary extends Friend {
  banknotes: number; // drafts included
  photoKey: string | null;
  showsOriginal: number;
  hasDrawing: number;
  pendingPhotoKey: string | null;
  pendingDrawingKey: string | null;
  inviteExpiresAt: string | null; // null without a link that still works
}

export async function getAllFriends(): Promise<FriendSummary[]> {
  const { results } = await env.DB.prepare(
    `SELECT f.id, f.name, count(b.id) AS banknotes, f.photo_key AS photoKey,
            f.shows_original AS showsOriginal,
            f.drawing_key IS NOT NULL AS hasDrawing, f.pending_photo_key AS pendingPhotoKey,
            f.pending_drawing_key AS pendingDrawingKey,
            iif(f.invite_expires_at > ?, f.invite_expires_at, NULL) AS inviteExpiresAt
     FROM friends f LEFT JOIN banknotes b ON b.friend_id = f.id GROUP BY f.id`,
  )
    .bind(new Date().toISOString())
    .all<FriendSummary>();
  return results.sort((a, b) => a.name.localeCompare(b.name, locale));
}

// False if another friend already has that name, whatever the capitals
export async function renameFriend(id: number, name: string): Promise<boolean> {
  const { meta } = await env.DB.prepare(
    `UPDATE friends SET name = ?1 WHERE id = ?2
     AND NOT EXISTS (SELECT 1 FROM friends WHERE name = ?1 COLLATE NOCASE AND id <> ?2)`,
  )
    .bind(name, id)
    .run();
  return meta.changes > 0;
}

// False if the friend still has banknotes, published or not
export async function deleteFriend(id: number): Promise<boolean> {
  const deleted = await env.DB.prepare(
    `DELETE FROM friends WHERE id = ?1
     AND NOT EXISTS (SELECT 1 FROM banknotes WHERE friend_id = ?1)
     RETURNING photo_key, original_key, drawing_key, pending_photo_key, pending_drawing_key`,
  )
    .bind(id)
    .first<Record<string, string | null>>();
  if (!deleted) return false;
  await deletePhotos(...Object.values(deleted));
  return true;
}

export async function countPendingPhotos(): Promise<number> {
  const count = await env.DB.prepare(
    "SELECT count(*) AS total FROM friends WHERE pending_photo_key IS NOT NULL",
  ).first<number>("total");
  return count ?? 0;
}
