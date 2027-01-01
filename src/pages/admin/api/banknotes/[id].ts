import type { APIRoute } from "astro";
import { deleteBanknote, findSameBanknotes, updateBanknote } from "../../../../lib/admin";
import { askToReplace, fail, readBanknoteRequest } from "../../../../lib/banknote-request";
import { getAnyBanknote } from "../../../../lib/collection";

// Photos that are not sent stay as they are
export const PUT: APIRoute = async ({ params, request }) => {
  const note = await getAnyBanknote(params.id!);
  if (!note) return fail(404);
  const data = await readBanknoteRequest(request);
  if (data instanceof Response) return data;
  const { input } = data;
  const keepsFront = Boolean(data.frontFromBack ? note.backPhotoKey : note.frontPhotoKey);
  if (!data.front && !keepsFront) return fail(422, ["front"]);
  // Both sides cannot end up with the same photo
  const movesBack = data.back !== null || data.removeBack || data.backFromFront;
  const movesFront = data.front !== null || data.frontFromBack;
  if (!data.front && data.frontFromBack && !movesBack) return fail(422, ["back"]);
  if (!data.back && data.backFromFront && !movesFront) return fail(422, ["front"]);

  // Only when it becomes another banknote, so two that were already equal can still be edited
  const isSame =
    input.currencyCode === note.currencyCode &&
    input.denomination === note.denomination &&
    input.year === note.year;
  const same = isSame || data.keepsBoth ? [] : await findSameBanknotes(input, note.id);
  const replaced = same.find((id) => id === data.replaces);
  if (same.length > 0 && !replaced) return askToReplace(same[0]);

  await updateBanknote(note.id, data);
  if (replaced) await deleteBanknote(replaced);
  return Response.json({ id: note.id });
};

export const DELETE: APIRoute = async ({ params }) => {
  const note = await getAnyBanknote(params.id!);
  if (!note) return fail(404);
  await deleteBanknote(note.id);
  return new Response(null, { status: 204 });
};
