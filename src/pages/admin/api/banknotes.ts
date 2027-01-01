import type { APIRoute } from "astro";
import { createBanknote, findSameBanknotes, updateBanknote } from "../../../lib/admin";
import { askToReplace, fail, readBanknoteRequest } from "../../../lib/banknote-request";

export const POST: APIRoute = async ({ request }) => {
  const data = await readBanknoteRequest(request);
  if (data instanceof Response) return data;
  if (!data.front) return fail(422, ["front"]);

  const { input, front, back } = data;
  const same = data.keepsBoth ? [] : await findSameBanknotes(input);
  if (same.length > 0) {
    const replaced = same.find((id) => id === data.replaces);
    if (!replaced) return askToReplace(same[0]);
    // It keeps its address and the date it joined the collection
    await updateBanknote(replaced, { input, front, back, removeBack: !back });
    return Response.json({ id: replaced });
  }

  const id = await createBanknote(input, front, back);
  return Response.json({ id }, { status: 201 });
};
