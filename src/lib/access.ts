import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

export interface AccessConfig {
  teamDomain: string | undefined;
  audience: string | undefined;
}

let cachedKeys: { teamDomain: string; keys: JWTVerifyGetKey } | undefined;

// The public keys are fetched once and refreshed by jose when they rotate
function remoteKeys(teamDomain: string): JWTVerifyGetKey {
  if (cachedKeys?.teamDomain !== teamDomain) {
    const url = new URL(`https://${teamDomain}/cdn-cgi/access/certs`);
    cachedKeys = { teamDomain, keys: createRemoteJWKSet(url) };
  }
  return cachedKeys.keys;
}

// Returns the email in a valid Cloudflare Access token, or null for anything else.
// It fails closed: missing settings, network errors and odd tokens are all null.
export async function verifyAccessToken(
  token: string | null,
  { teamDomain, audience }: AccessConfig,
  keys?: JWTVerifyGetKey,
): Promise<string | null> {
  if (!token || !teamDomain || !audience) return null;
  try {
    const { payload } = await jwtVerify(token, keys ?? remoteKeys(teamDomain), {
      algorithms: ["RS256"],
      issuer: `https://${teamDomain}`,
      audience,
      requiredClaims: ["exp", "email"],
    });
    if (payload.type !== "app") return null;
    return typeof payload.email === "string" && payload.email ? payload.email : null;
  } catch {
    return null;
  }
}

// True for /admin and everything below it, however the path is written
export function isAdminPath(pathname: string): boolean {
  let path = pathname;
  try {
    path = decodeURIComponent(pathname);
  } catch {
    // Badly encoded paths are checked as they came
  }
  return /^\/+admin(\/|$)/i.test(path);
}

const SAFE_METHODS = new Set(["GET", "HEAD"]);

// Writes must come from a page of this same site
export const isTrustedOrigin = (request: Request, siteOrigin: string) =>
  SAFE_METHODS.has(request.method) || request.headers.get("Origin") === siteOrigin;
