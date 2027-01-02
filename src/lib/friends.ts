import { env } from "cloudflare:workers";
import { DEFAULT_LOCALE } from "../i18n";
import type { Friend } from "./collection";
import { findNameStyle, NAME_STYLES } from "./friend-names";
import { deletePhotos } from "./photo-store";

export interface FriendSummary extends Friend {
  displayName: string; // how the public pages show the name
  banknotes: number; // drafts included
  photoKey: string | null;
  showsOriginal: number;
  isOwner: number; // her photo is the portrait of the about page
  hasDrawing: number;
  pendingPhotoKey: string | null;
  pendingDrawingKey: string | null;
  inviteExpiresAt: string | null; // null without a link that still works
}

export async function getAllFriends(): Promise<FriendSummary[]> {
  const { results } = await env.DB.prepare(
    `SELECT f.id, f.name, coalesce(f.display_name, f.name) AS displayName, count(b.id) AS banknotes, f.photo_key AS photoKey,
            f.shows_original AS showsOriginal, f.is_owner AS isOwner,
            f.drawing_key IS NOT NULL AS hasDrawing, f.pending_photo_key AS pendingPhotoKey,
            f.pending_drawing_key AS pendingDrawingKey,
            iif(f.invite_expires_at > ?, f.invite_expires_at, NULL) AS inviteExpiresAt
     FROM friends f LEFT JOIN banknotes b ON b.friend_id = f.id GROUP BY f.id`,
  )
    .bind(new Date().toISOString())
    .all<FriendSummary>();
  return results.sort((a, b) => a.name.localeCompare(b.name, DEFAULT_LOCALE));
}

// A ready-made style follows the name when only the name changes: "J. Illán" becomes "J. García".
// False if another friend already has that name, whatever the capitals.
export async function renameFriend(id: number, name: string, displayName: string): Promise<boolean> {
  const current = await env.DB.prepare(
    "SELECT name, coalesce(display_name, name) AS displayName FROM friends WHERE id = ?",
  )
    .bind(id)
    .first<{ name: string; displayName: string }>();
  if (!current) return false;
  const style = displayName === current.displayName && findNameStyle(current.name, displayName);
  const shown = style ? NAME_STYLES[style](name) : displayName;
  const { meta } = await env.DB.prepare(
    `UPDATE friends SET name = ?1, display_name = nullif(?3, ?1) WHERE id = ?2
     AND NOT EXISTS (SELECT 1 FROM friends WHERE name = ?1 COLLATE NOCASE AND id <> ?2)`,
  )
    .bind(name, id, shown)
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
