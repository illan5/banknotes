// Photo handling in the browser. Drawing on a canvas and encoding again drops all
// metadata, GPS included, so no original file ever leaves the device.

export type Point = [number, number];

const MAX_SOURCE = 2600; // px of the longest side of the full photo
const MAX_WIDTH = 1400; // px of the longest side of the cropped banknote

export async function loadPhoto(file: Blob): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, MAX_SOURCE / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

// A quarter turn clockwise
export function rotatePhoto(photo: HTMLCanvasElement): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = photo.height;
  canvas.height = photo.width;
  const context = canvas.getContext("2d")!;
  context.translate(canvas.width, 0);
  context.rotate(Math.PI / 2);
  context.drawImage(photo, 0, 0);
  return canvas;
}

// WebP, or JPEG in browsers that cannot encode WebP (Safari returns PNG instead)
export async function encodePhoto(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  const encode = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  const webp = await encode("image/webp");
  if (webp?.type === "image/webp") return webp;
  const jpeg = await encode("image/jpeg");
  if (!jpeg) throw new Error("The photo could not be encoded");
  return jpeg;
}

// Homography from a width x height rectangle to four points, clockwise from top left
export function homography(width: number, height: number, points: Point[]): number[] | null {
  const source: Point[] = [[0, 0], [width, 0], [width, height], [0, height]];
  const m: number[][] = [];
  source.forEach(([x, y], i) => {
    const [u, v] = points[i];
    m.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  });
  for (let c = 0; c < 8; c++) {
    let pivot = c;
    for (let i = c + 1; i < 8; i++) if (Math.abs(m[i][c]) > Math.abs(m[pivot][c])) pivot = i;
    [m[c], m[pivot]] = [m[pivot], m[c]];
    if (Math.abs(m[c][c]) < 1e-9) return null;
    for (let i = 0; i < 8; i++) {
      if (i === c) continue;
      const factor = m[i][c] / m[c][c];
      for (let j = c; j < 9; j++) m[i][j] -= factor * m[c][j];
    }
  }
  return m.map((row, i) => row[8] / row[i]);
}

export const isConvex = (points: Point[]) =>
  points.every((a, i) => {
    const b = points[(i + 1) % 4];
    const c = points[(i + 2) % 4];
    return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 0;
  });

// Straightens the area between the corners (0 to 1). Null if they make no sense.
export function cropPhoto(photo: HTMLCanvasElement, corners: Point[]): HTMLCanvasElement | null {
  const { width: sw, height: sh } = photo;
  const p = corners.map(([x, y]): Point => [x * (sw - 1), y * (sh - 1)]);
  if (!isConvex(p)) return null;

  const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const across = (distance(p[0], p[1]) + distance(p[3], p[2])) / 2;
  const down = (distance(p[0], p[3]) + distance(p[1], p[2])) / 2;
  const scale = Math.min(1, MAX_WIDTH / Math.max(across, down));
  const width = Math.round(across * scale);
  const height = Math.round(down * scale);
  if (width < 40 || height < 40) return null;
  const h = homography(width, height, p);
  if (!h) return null;

  const source = photo.getContext("2d")!.getImageData(0, 0, sw, sh).data;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  const output = context.createImageData(width, height);
  const clamp = (value: number, max: number) => Math.min(max, Math.max(0, value));

  for (let y = 0, q = 0; y < height; y++) {
    for (let x = 0; x < width; x++, q += 4) {
      const z = h[6] * x + h[7] * y + 1;
      const u = clamp((h[0] * x + h[1] * y + h[2]) / z, sw - 1.001);
      const v = clamp((h[3] * x + h[4] * y + h[5]) / z, sh - 1.001);
      const ui = u | 0;
      const vi = v | 0;
      const fu = u - ui;
      const fv = v - vi;
      const top = (vi * sw + ui) * 4;
      const bottom = top + sw * 4;
      for (let c = 0; c < 3; c++) {
        output.data[q + c] =
          (source[top + c] * (1 - fu) + source[top + 4 + c] * fu) * (1 - fv) +
          (source[bottom + c] * (1 - fu) + source[bottom + 4 + c] * fu) * fv;
      }
      output.data[q + 3] = 255;
    }
  }
  context.putImageData(output, 0, 0);
  return canvas;
}
