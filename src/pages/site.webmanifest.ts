import type { APIRoute } from "astro";
import { locale, t } from "../i18n";

// Name and icons for the home screen of Android phones
export const GET: APIRoute = () =>
  Response.json(
    {
      name: t("site.title"),
      lang: locale,
      start_url: "/",
      display: "browser",
      icons: [192, 512].map((size) => ({
        src: `/icon-${size}.png`,
        sizes: `${size}x${size}`,
        type: "image/png",
        purpose: "any maskable",
      })),
    },
    { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=86400" } },
  );
