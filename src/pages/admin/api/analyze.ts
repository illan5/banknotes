import Anthropic from "@anthropic-ai/sdk";
import type { APIRoute } from "astro";
import { env } from "cloudflare:workers";
import { findUnknownCodes } from "../../../lib/admin";
import { suggestBanknote } from "../../../lib/banknote-ai";
import { readImage, type ValidImage } from "../../../lib/images";

const MAX_BODY_BYTES = 4 * 1024 * 1024; // two cropped photos

const fail = (status: number) => new Response(null, { status });

// Suggests the data of a banknote from its photos. It saves nothing.
export const POST: APIRoute = async ({ request }) => {
  const length = Number(request.headers.get("Content-Length"));
  if (!(length > 0)) return fail(411);
  if (length > MAX_BODY_BYTES) return fail(413);

  const photos: ValidImage[] = [];
  try {
    const form = await request.formData();
    for (const side of ["front", "back"]) {
      const file = form.get(side);
      if (file === null && side === "back") continue;
      const photo = file instanceof File ? await readImage(file) : null;
      if (!photo) return fail(422);
      photos.push(photo);
    }
  } catch {
    return fail(400);
  }

  try {
    if (!env.ANTHROPIC_API_KEY) throw new Error("The API key is missing");
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: 120_000, maxRetries: 1 });
    const suggestion = await suggestBanknote(photos, client);
    const unknown = await findUnknownCodes({
      countryCode: suggestion.country ?? "",
      currencyCode: suggestion.currency ?? "",
    });
    for (const name of unknown) suggestion[name] = null;
    return Response.json(suggestion);
  } catch (error) {
    // Never the whole error: it can hold parts of the request
    const reason = error instanceof Anthropic.APIError ? `API error ${error.status}` : String(error).slice(0, 100);
    console.error(`Banknote suggestion failed: ${reason}`);
    return fail(502);
  }
};
