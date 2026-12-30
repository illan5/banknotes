import type { APIRoute } from "astro";
import { deleteBanknote, updateBanknote } from "../../../../lib/admin";
import { fail, readBanknoteRequest } from "../../../../lib/banknote-request";
import { getAnyBanknote } from "../../../../lib/collection";

// Photos that are not sent stay as they are
export const PUT: APIRoute = async ({ params, request }) => {
  const note = await getAnyBanknote(params.id!);
  if (!note) return fail(404);
  const data = await readBanknoteRequest(request);
  if (data instanceof Response) return data;
  if (!data.front && !note.frontPhotoKey) return fail(422, ["front"]);

  await updateBanknote(note.id, data);
  return Response.json({ id: note.id });
};

export const DELETE: APIRoute = async ({ params }) => {
  const note = await getAnyBanknote(params.id!);
  if (!note) return fail(404);
  await deleteBanknote(note.id);
  return new Response(null, { status: 204 });
};
