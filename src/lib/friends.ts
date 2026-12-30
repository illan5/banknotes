import { env } from "cloudflare:workers";
import { locale } from "../i18n";
import type { Friend } from "./collection";

export interface FriendSummary extends Friend {
  banknotes: number; // drafts included
}

export async function getAllFriends(): Promise<FriendSummary[]> {
  const { results } = await env.DB.prepare(
    `SELECT f.id, f.name, count(b.id) AS banknotes
     FROM friends f LEFT JOIN banknotes b ON b.friend_id = f.id GROUP BY f.id`,
  ).all<FriendSummary>();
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
  const { meta } = await env.DB.prepare(
    `DELETE FROM friends WHERE id = ?1
     AND NOT EXISTS (SELECT 1 FROM banknotes WHERE friend_id = ?1)`,
  )
    .bind(id)
    .run();
  return meta.changes > 0;
}
