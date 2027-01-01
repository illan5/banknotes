// Finds the four corners of a banknote on a plain table. It runs in the browser, without AI:
// what differs from the table is the banknote, and a straight line is fitted to each side.

import { isConvex, type Point } from "./photo";

const MAX_SIZE = 400; // px of the longest side: enough for the sides, and fast on a phone
const LIMIT = 9; // smallest difference with the table that counts
const SAMPLES = 48; // points looked at along a doubtful side
const DOUBTFUL = 0.6; // share of the points of a side that agree

interface Side {
  slope: number;
  start: number;
  support: number; // share of the points that lie on the line
}

// Least squares of value = k0 + k1 x + k2 y + k3 x² + k4 y² + k5 xy
const terms = (x: number, y: number) => [1, x, y, x * x, y * y, x * y];
const evaluate = (k: number[], x: number, y: number) =>
  k[0] + k[1] * x + k[2] * y + k[3] * x * x + k[4] * y * y + k[5] * x * y;

function fitSurface(points: { x: number; y: number; value: number }[]): number[] {
  const m = terms(0, 0).map(() => new Array<number>(7).fill(0));
  for (const { x, y, value } of points) {
    const f = terms(x, y);
    for (let a = 0; a < 6; a++) {
      for (let b = 0; b < 6; b++) m[a][b] += f[a] * f[b];
      m[a][6] += f[a] * value;
    }
  }
  for (let c = 0; c < 6; c++) {
    let pivot = c;
    for (let i = c + 1; i < 6; i++) if (Math.abs(m[i][c]) > Math.abs(m[pivot][c])) pivot = i;
    [m[c], m[pivot]] = [m[pivot], m[c]];
    for (let i = 0; i < 6; i++) {
      if (i === c) continue;
      const factor = m[i][c] / (m[c][c] || 1e-9);
      for (let j = c; j < 7; j++) m[i][j] -= factor * m[c][j];
    }
  }
  return m.map((row, i) => row[6] / (row[i] || 1e-9));
}

// How much each pixel differs from the table, whose light is never even. The table is
// taken from the edge of the photo.
function compareWithTable(pixels: Uint8ClampedArray, width: number, height: number) {
  const size = width * height;
  const channels = [0, 1, 2].map(() => new Float32Array(size));
  for (let i = 0; i < size; i++) {
    const r = pixels[i * 4];
    const g = pixels[i * 4 + 1];
    const b = pixels[i * 4 + 2];
    channels[0][i] = 0.3 * r + 0.59 * g + 0.11 * b;
    channels[1][i] = r - g;
    channels[2][i] = b - g;
  }
  const edge: number[] = [];
  const margin = Math.round(Math.min(width, height) * 0.04);
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (x < margin || y < margin || x >= width - margin || y >= height - margin) {
        edge.push(y * width + x);
      }
    }
  }
  const place = (i: number) => [(i % width) / width - 0.5, Math.floor(i / width) / height - 0.5];
  const median = (values: number[]) => values.sort((a, b) => a - b)[values.length >> 1];

  const surfaces = channels.map((channel) => {
    let used = edge;
    let surface: number[] = [];
    for (let pass = 0; pass < 4; pass++) {
      surface = fitSurface(used.map((i) => {
        const [x, y] = place(i);
        return { x, y, value: channel[i] };
      }));
      const errors = edge.map((i) => Math.abs(evaluate(surface, place(i)[0], place(i)[1]) - channel[i]));
      const limit = median([...errors]) * 3 + 4;
      used = edge.filter((_, j) => errors[j] < limit);
    }
    return surface;
  });

  const isLightTable = median(edge.map((i) => channels[0][i])) > 120;
  const difference = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    const x = (i % width) / width - 0.5;
    const y = Math.floor(i / width) / height - 0.5;
    const light = channels[0][i] - evaluate(surfaces[0], x, y);
    const red = channels[1][i] - evaluate(surfaces[1], x, y);
    const blue = channels[2][i] - evaluate(surfaces[2], x, y);
    // On a light table, something brighter and without colour is the reflection of a lamp
    const brightness = isLightTable && light > 0 ? 0 : light * 0.7;
    difference[i] = Math.hypot(brightness, red * 1.6, blue * 1.6);
  }
  const noise = edge.map((i) => difference[i]).sort((a, b) => a - b)[Math.floor(edge.length * 0.9)];
  return { difference, noise };
}

// Grows (or shrinks) the marked area by some pixels
function spread(mask: Uint8Array, width: number, radius: number, grows: boolean): Uint8Array {
  let source = mask;
  for (const step of [1, width]) {
    const result = new Uint8Array(mask.length);
    for (let i = 0; i < mask.length; i++) {
      let value = grows ? 0 : 1;
      for (let j = -radius; j <= radius; j++) {
        const at = i + j * step;
        const isInside =
          at >= 0 && at < mask.length &&
          (step !== 1 || Math.floor(at / width) === Math.floor(i / width));
        if ((isInside ? source[at] : 0) === (grows ? 1 : 0)) {
          value = grows ? 1 : 0;
          break;
        }
      }
      result[i] = value;
    }
    source = result;
  }
  return source;
}

function largestArea(mask: Uint8Array, width: number): Uint8Array | null {
  const seen = new Uint8Array(mask.length);
  let largest: number[] = [];
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || seen[i]) continue;
    const area = [i];
    seen[i] = 1;
    for (let next = 0; next < area.length; next++) {
      const at = area[next];
      const x = at % width;
      for (const near of [x > 0 ? at - 1 : -1, x < width - 1 ? at + 1 : -1, at - width, at + width]) {
        if (near < 0 || near >= mask.length || !mask[near] || seen[near]) continue;
        seen[near] = 1;
        area.push(near);
      }
    }
    if (area.length > largest.length) largest = area;
  }
  if (largest.length < mask.length * 0.06) return null;
  const result = new Uint8Array(mask.length);
  for (const at of largest) result[at] = 1;
  return result;
}

// The line that most of the points agree on. Folded corners and loose spots do not move it.
function fitSide(points: Point[]): Side | null {
  let best: Side | null = null;
  let bestCount = 0;
  for (let k = 0; k < 500; k++) {
    const a = points[(k * 7919) % points.length];
    const b = points[(k * 104729 + 37) % points.length];
    if (Math.abs(a[0] - b[0]) < points.length * 0.25) continue;
    const slope = (b[1] - a[1]) / (b[0] - a[0]);
    const start = a[1] - slope * a[0];
    if (Math.abs(slope) > 0.5) continue;
    let count = 0;
    for (const [x, y] of points) if (Math.abs(y - slope * x - start) < 1.5) count++;
    if (count > bestCount) {
      bestCount = count;
      best = { slope, start, support: count / points.length };
    }
  }
  return best;
}

// Pale borders are hard to tell from a pale table, and the area ends at the printed part. So a
// doubtful side moves to the furthest line around it where the picture changes, even a little.
function refineSide(pixels: Uint8ClampedArray, width: number, height: number, [a, b]: Point[], reach: number): Point[] {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const out: Point = [(b[1] - a[1]) / length, (a[0] - b[0]) / length];
  // Blends the four pixels around, so the grain of the table does not look like an edge
  const color = (x: number, y: number, c: number) => {
    x = Math.min(width - 1.01, Math.max(0, x));
    y = Math.min(height - 1.01, Math.max(0, y));
    const column = Math.floor(x);
    const row = Math.floor(y);
    const i = (row * width + column) * 4 + c;
    const above = pixels[i] + (pixels[i + 4] - pixels[i]) * (x - column);
    const below = pixels[i + width * 4] + (pixels[i + width * 4 + 4] - pixels[i + width * 4]) * (x - column);
    return above + (below - above) * (y - row);
  };
  const first = -Math.round(reach * 0.02);
  const steps = Math.round(reach * 0.1) - first + 1;
  const at = (k: number) => (k + 2) / (SAMPLES + 3);
  const changes = new Float32Array(SAMPLES * steps);
  for (let k = 0; k < SAMPLES; k++) {
    for (let step = 0; step < steps; step++) {
      const x = a[0] + (b[0] - a[0]) * at(k) + out[0] * (first + step);
      const y = a[1] + (b[1] - a[1]) * at(k) + out[1] * (first + step);
      let change = 0;
      for (let c = 0; c < 3; c++) {
        change += Math.abs(
          color(x + out[0] * 1.5, y + out[1] * 1.5, c) - color(x - out[0] * 1.5, y - out[1] * 1.5, c),
        );
      }
      changes[k * steps + step] = change / 3;
    }
  }
  // Every line between a step of one end and a close step of the other
  const lines: { from: number; to: number; strength: number }[] = [];
  for (let from = 0; from < steps; from++) {
    for (let to = Math.max(0, from - 10); to <= Math.min(steps - 1, from + 10); to++) {
      let agreeing = 0;
      let strength = 0;
      for (let k = 0; k < SAMPLES; k++) {
        const step = Math.floor(from + (to - from) * at(k));
        const change = Math.max(changes[k * steps + step], changes[k * steps + Math.min(steps - 1, step + 1)]);
        if (change > 5) agreeing++;
        strength += Math.min(change, 25);
      }
      if (agreeing >= SAMPLES * 0.75) lines.push({ from, to, strength });
    }
  }
  if (lines.length === 0) return [a, b];
  // Much weaker lines are a shadow or the grain of the wood
  const strongest = Math.max(...lines.map(({ strength }) => strength));
  const clear = lines.filter(({ strength }) => strength * 3 >= strongest);
  const furthest = Math.max(...clear.map(({ from, to }) => from + to));
  const best = clear
    .filter(({ from, to }) => from + to >= furthest - 8)
    .reduce((one, other) => (other.strength > one.strength ? other : one));
  return [
    [a[0] + out[0] * (first + best.from), a[1] + out[1] * (first + best.from)],
    [b[0] + out[0] * (first + best.to), b[1] + out[1] * (first + best.to)],
  ];
}

// Where two lines meet, each one given by two points
function meet([a, b]: Point[], [c, d]: Point[]): Point {
  const r = [b[0] - a[0], b[1] - a[1]];
  const s = [d[0] - c[0], d[1] - c[1]];
  const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / (r[0] * s[1] - r[1] * s[0]);
  return [a[0] + t * r[0], a[1] + t * r[1]];
}

// Corners from 0 to 1, clockwise from top left, or null if there is nothing clear enough
export function findCorners(pixels: Uint8ClampedArray, width: number, height: number): Point[] | null {
  const { difference, noise } = compareWithTable(pixels, width, height);
  const limit = Math.max(LIMIT, noise * 1.5);
  let mask: Uint8Array = Uint8Array.from(difference, (value) => (value > limit ? 1 : 0));
  mask = spread(spread(mask, width, 4, true), width, 4, false); // fills the light gaps
  mask = spread(spread(mask, width, 3, false), width, 3, true); // removes the loose spots
  const note = largestArea(mask, width);
  if (!note) return null;

  // First and last marked pixel of every column and of every row
  const sides: Record<"top" | "bottom" | "left" | "right", Point[]> = { top: [], bottom: [], left: [], right: [] };
  for (let x = 0; x < width; x++) {
    let [first, last] = [-1, -1];
    for (let y = 0; y < height; y++) if (note[y * width + x]) { if (first < 0) first = y; last = y; }
    if (first >= 0) { sides.top.push([x, first]); sides.bottom.push([x, last]); }
  }
  for (let y = 0; y < height; y++) {
    let [first, last] = [-1, -1];
    for (let x = 0; x < width; x++) if (note[y * width + x]) { if (first < 0) first = x; last = x; }
    if (first >= 0) { sides.left.push([y, first]); sides.right.push([y, last]); }
  }
  const [top, bottom, left, right] = [sides.top, sides.bottom, sides.left, sides.right].map(fitSide);
  if (!top || !bottom || !left || !right) return null;
  if (Math.min(top.support, bottom.support, left.support, right.support) < 0.25) return null;

  const cross = (row: Side, column: Side): Point => {
    const y = (row.slope * column.start + row.start) / (1 - row.slope * column.slope);
    return [column.slope * y + column.start, y];
  };
  const rough = [cross(top, left), cross(top, right), cross(bottom, right), cross(bottom, left)];
  const reach = Math.hypot(rough[1][0] - rough[0][0], rough[1][1] - rough[0][1]);
  const lines = [top, right, bottom, left].map(({ support }, i) => {
    const line = [rough[i], rough[(i + 1) % 4]];
    return support > DOUBTFUL ? line : refineSide(pixels, width, height, line, reach);
  });
  const corners = lines.map((line, i): Point => {
    const [x, y] = meet(lines[(i + 3) % 4], line);
    return [x / (width - 1), y / (height - 1)];
  });
  const isInside = corners.every(([x, y]) => x > -0.05 && x < 1.05 && y > -0.05 && y < 1.05);
  if (!isInside || !isConvex(corners)) return null;
  return corners.map(([x, y]): Point => [Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))]);
}

// The same for a photo of any size
export function detectCorners(photo: HTMLCanvasElement): Point[] | null {
  const scale = Math.min(1, MAX_SIZE / Math.max(photo.width, photo.height));
  const small = document.createElement("canvas");
  small.width = Math.round(photo.width * scale);
  small.height = Math.round(photo.height * scale);
  const context = small.getContext("2d")!;
  context.imageSmoothingQuality = "high";
  context.drawImage(photo, 0, 0, small.width, small.height);
  const { data } = context.getImageData(0, 0, small.width, small.height);
  return findCorners(data, small.width, small.height);
}
