import type { APIRoute } from "astro";

// Name and icons for the home screen of Android phones
export const GET: APIRoute = ({ locals: { i18n } }) =>
  Response.json(
    {
      name: i18n.t("site.title"),
      lang: i18n.locale,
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
