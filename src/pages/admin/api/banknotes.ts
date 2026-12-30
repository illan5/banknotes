import type { APIRoute } from "astro";
import { createBanknote } from "../../../lib/admin";
import { fail, readBanknoteRequest } from "../../../lib/banknote-request";

export const POST: APIRoute = async ({ request }) => {
  const data = await readBanknoteRequest(request);
  if (data instanceof Response) return data;
  if (!data.front) return fail(422, ["front"]);

  const id = await createBanknote(data.input, data.front, data.back);
  return Response.json({ id }, { status: 201 });
};
