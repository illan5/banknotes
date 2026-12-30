import { MAX_PHOTO_BYTES, readImage, type ValidImage } from "./images";

// Reads the single photo of a form. Returns the HTTP status if anything is wrong.
export async function readPhotoUpload(request: Request): Promise<ValidImage | number> {
  const length = Number(request.headers.get("Content-Length"));
  if (!(length > 0)) return 411;
  if (length > MAX_PHOTO_BYTES + 64 * 1024) return 413;
  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("photo");
  } catch {
    return 400;
  }
  return (file instanceof File ? await readImage(file) : null) ?? 422;
}
