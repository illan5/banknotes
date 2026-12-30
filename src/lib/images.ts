export const MAX_PHOTO_BYTES = 6 * 1024 * 1024;

export interface ValidImage {
  bytes: Uint8Array<ArrayBuffer>;
  extension: "webp" | "jpg";
}

const ascii = (bytes: Uint8Array, start: number, length: number) =>
  String.fromCharCode(...bytes.subarray(start, start + length));

// Copies a WebP without its metadata chunks; null if the structure is broken
function cleanWebp(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const output = new Uint8Array(bytes.length);
  output.set(bytes.subarray(0, 12));
  let size = 12;
  let hasImage = false;
  for (let i = 12; i < bytes.length; ) {
    if (i + 8 > bytes.length) return null;
    const type = ascii(bytes, i, 4);
    const length = 8 + view.getUint32(i + 4, true);
    const padded = length + (length % 2);
    if (i + length > bytes.length) return null;
    if (type === "VP8 " || type === "VP8L") hasImage = true;
    if (type !== "EXIF" && type !== "XMP ") {
      output.set(bytes.subarray(i, i + padded), size);
      if (type === "VP8X") output[size + 8] &= ~0b1100; // the EXIF and XMP flags
      size += padded;
    }
    i += padded;
  }
  if (!hasImage || size > output.length) return null;
  new DataView(output.buffer).setUint32(4, size - 8, true);
  return output.slice(0, size);
}

// Copies a JPEG without EXIF, XMP, IPTC or comments; null if the structure is broken
function cleanJpeg(bytes: Uint8Array): Uint8Array<ArrayBuffer> | null {
  const METADATA = new Set([0xe1, 0xed, 0xfe]);
  const output = new Uint8Array(bytes.length);
  output.set(bytes.subarray(0, 2));
  let size = 2;
  for (let i = 2; i + 4 <= bytes.length; ) {
    if (bytes[i] !== 0xff) return null;
    const marker = bytes[i + 1];
    if (marker === 0xda) {
      output.set(bytes.subarray(i), size); // image data, up to the end
      return output.slice(0, size + bytes.length - i);
    }
    const length = 2 + ((bytes[i + 2] << 8) | bytes[i + 3]);
    if (length < 4 || i + length > bytes.length) return null;
    if (!METADATA.has(marker)) {
      output.set(bytes.subarray(i, i + length), size);
      size += length;
    }
    i += length;
  }
  return null;
}

// Trusts the content, never a name or a declared type
export function cleanImage(bytes: Uint8Array): ValidImage | null {
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") {
    const clean = cleanWebp(bytes);
    return clean && { bytes: clean, extension: "webp" };
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    const clean = cleanJpeg(bytes);
    return clean && { bytes: clean, extension: "jpg" };
  }
  return null;
}

export async function readImage(file: File): Promise<ValidImage | null> {
  if (file.size < 100 || file.size > MAX_PHOTO_BYTES) return null;
  return cleanImage(new Uint8Array(await file.arrayBuffer()));
}
