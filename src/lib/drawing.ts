import { env } from "cloudflare:workers";
import { cleanImage, type ValidImage } from "./images";

const MODEL = "@cf/black-forest-labs/flux-2-klein-4b";
const TIMEOUT_MS = 30_000;
const PROMPT = `Redraw this photo as a fine engraved portrait like the ones on old banknotes: dark brown ink,
delicate cross-hatching and curved engraving lines. Strictly monochrome sepia: no other colour anywhere,
clothes included. Clearly a drawing and not a photo. Keep the same person: same face shape, features,
hairstyle, age, expression, glasses and clothes, same framing. Plain warm cream paper background.
No text, no border, no signature.`;

// Turns a portrait photo into an engraving. Null if it is not possible right now, for
// example when the free daily allowance of Workers AI has run out.
export async function drawPortrait({ bytes, extension }: ValidImage): Promise<ValidImage | null> {
  try {
    const form = new FormData();
    form.set("prompt", PROMPT);
    form.set("width", "608"); // the shape of PassportPhoto, in multiples of 16
    form.set("height", "768");
    const type = extension === "webp" ? "image/webp" : "image/jpeg";
    form.set("input_image_0", new Blob([bytes], { type }), `photo.${extension}`);
    const packed = new Response(form);

    const timeout = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error("Timeout")), TIMEOUT_MS);
    });
    const result = await Promise.race([
      env.AI.run(MODEL, {
        multipart: { body: packed.body!, contentType: packed.headers.get("Content-Type")! },
      }),
      timeout,
    ]);
    const image = (result as { image?: string }).image ?? "";
    const drawing = cleanImage(Uint8Array.from(atob(image), (char) => char.charCodeAt(0)));
    if (!drawing) throw new Error("The answer is not a valid image");
    return drawing;
  } catch (error) {
    console.error(`Portrait drawing failed: ${String(error).slice(0, 120)}`);
    return null;
  }
}
