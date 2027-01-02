import { env } from "cloudflare:workers";
import { defineMiddleware } from "astro:middleware";
import { DEFAULT_LOCALE, getI18n } from "./i18n";
import { isAdminPath, isTrustedOrigin, verifyAccessToken } from "./lib/access";
import { findLocale, siteUrl, withoutWww } from "./lib/sites";

// For every page. A page that sets one of them itself keeps its own value.
const SITE_HEADERS = {
  "Content-Security-Policy": "frame-ancestors 'none'; base-uri 'self'; object-src 'none'",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
};
const ADMIN_HEADERS = {
  "Cache-Control": "private, no-store",
  "Content-Security-Policy": "frame-ancestors 'none'",
  "Referrer-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex",
};

const forbidden = () =>
  new Response(getI18n(DEFAULT_LOCALE).t("admin.forbidden"), {
    status: 403,
    headers: { ...ADMIN_HEADERS, "Content-Type": "text/plain; charset=utf-8" },
  });

// Second lock behind Cloudflare Access: every /admin request is checked here too
export const onRequest = defineMiddleware(async (context, next) => {
  // Before anything else, so nothing is ever served under www
  const Location = withoutWww(context.url);
  if (Location) return new Response(null, { status: 301, headers: { ...SITE_HEADERS, Location } });

  const locale = findLocale(context.url.hostname);
  context.locals.i18n = getI18n(locale);
  const isAdmin = isAdminPath(context.url.pathname) || isAdminPath(context.routePattern);
  if (!isAdmin) {
    const response = await next();
    for (const [name, value] of Object.entries(SITE_HEADERS)) {
      if (!response.headers.has(name)) response.headers.set(name, value);
    }
    return response;
  }

  // The panel is only on the main domain, the one that Access protects. Other domains lead there.
  if (locale !== DEFAULT_LOCALE) {
    if (!["GET", "HEAD"].includes(context.request.method)) {
      return new Response(null, { status: 404, headers: ADMIN_HEADERS });
    }
    const Location = siteUrl(DEFAULT_LOCALE, `${context.url.pathname}${context.url.search}`);
    return new Response(null, { status: 302, headers: { ...ADMIN_HEADERS, Location } });
  }

  // There is no Access in front of the dev server; builds never include this branch
  const email = import.meta.env.DEV
    ? "dev@localhost"
    : await verifyAccessToken(context.request.headers.get("Cf-Access-Jwt-Assertion"), {
        teamDomain: env.ACCESS_TEAM_DOMAIN,
        audience: env.ACCESS_AUD,
      });
  if (!email) return forbidden();
  if (!isTrustedOrigin(context.request, context.url.origin)) return forbidden();

  context.locals.adminEmail = email;
  const response = await next();
  for (const [name, value] of Object.entries(ADMIN_HEADERS)) response.headers.set(name, value);
  return response;
});
