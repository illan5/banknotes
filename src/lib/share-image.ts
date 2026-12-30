import { env } from "cloudflare:workers";

// Preview of a banknote for shared links: its photo on the table, as the JPEG that
// WhatsApp and others expect. The background and the shadow are in public/share/.
const WIDTH = 1200;
const HEIGHT = 630;
const MAX_NOTE = { width: 1040, height: 530 };
// The soft edge of shadow.png: 40 of its 600 x 300 pixels on each side
const SHADOW_EDGE = { x: 40 / 520, y: 40 / 220 };

async function readAsset(path: string, origin: string): Promise<ReadableStream> {
  const response = await env.ASSETS.fetch(new URL(path, origin));
  if (!response.ok || !response.body) throw new Error(`Missing ${path}`);
  return response.body;
}

export async function drawShareImage(photoKey: string, origin: string): Promise<Response> {
  const [photo, table, shadow] = await Promise.all([
    env.PHOTOS.get(photoKey),
    readAsset("/share/table.jpg", origin),
    readAsset("/share/shadow.png", origin),
  ]);
  if (!photo) throw new Error("Missing photo");
  const bytes = await photo.arrayBuffer();
  const info = await env.IMAGES.info(new Blob([bytes]).stream());
  if (!("width" in info)) throw new Error("Unknown photo size");

  const scale = Math.min(MAX_NOTE.width / info.width, MAX_NOTE.height / info.height);
  const width = Math.round(info.width * scale);
  const height = Math.round(info.height * scale);
  const left = Math.round((WIDTH - width) / 2);
  const top = Math.round((HEIGHT - height) / 2);
  const edge = { x: Math.round(width * SHADOW_EDGE.x), y: Math.round(height * SHADOW_EDGE.y) };

  const image = await env.IMAGES.input(table)
    .draw(
      env.IMAGES.input(shadow).transform({
        width: width + 2 * edge.x,
        height: height + 2 * edge.y,
        fit: "squeeze",
      }),
      { left: Math.max(0, left - edge.x + 6), top: Math.max(0, top - edge.y + 14) },
    )
    .draw(env.IMAGES.input(new Blob([bytes]).stream()).transform({ width, height, fit: "squeeze" }), { left, top })
    .output({ format: "image/jpeg", quality: 82 });
  return image.response();
}
