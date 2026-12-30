import { env } from "cloudflare:workers";

const VALID_DAYS = 7;

const base64url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");

export async function hashToken(token: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return base64url(new Uint8Array(digest));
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
