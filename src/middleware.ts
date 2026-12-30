import { env } from "cloudflare:workers";
import { defineMiddleware } from "astro:middleware";
import { t } from "./i18n";
import { isAdminPath, isTrustedOrigin, verifyAccessToken } from "./lib/access";

const ADMIN_HEADERS = {
  "Cache-Control": "private, no-store",
  "Content-Security-Policy": "frame-ancestors 'none'",
  "Referrer-Policy": "same-origin",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex",
};

const forbidden = () =>
  new Response(t("admin.forbidden"), {
    status: 403,
    headers: { ...ADMIN_HEADERS, "Content-Type": "text/plain; charset=utf-8" },
  });

// Second lock behind Cloudflare Access: every /admin request is checked here too
export const onRequest = defineMiddleware(async (context, next) => {
  const isAdmin = isAdminPath(context.url.pathname) || isAdminPath(context.routePattern);
  if (!isAdmin) return next();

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
