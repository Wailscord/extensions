export interface Fry {
  x: number;
  y: number;
  inner: number;
  outer: number;
  strength: number;
}

const BLOCK = 8;

export function heat(distance: number, inner: number, outer: number): number {
  if (outer <= inner) return distance > inner ? 1 : 0;
  const part = Math.min(1, Math.max(0, (distance - inner) / (outer - inner)));
  return part * part * (3 - 2 * part);
}

const luma = (data: Uint8ClampedArray, at: number) => 0.3 * data[at] + 0.59 * data[at + 1] + 0.11 * data[at + 2];

function blockColors(data: Uint8ClampedArray, width: number, height: number) {
  const columns = Math.ceil(width / BLOCK), sums = new Float32Array(columns * Math.ceil(height / BLOCK) * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const at = (y * width + x) * 4, block = (Math.floor(y / BLOCK) * columns + Math.floor(x / BLOCK)) * 4, light = luma(data, at);
    for (let i = 0; i < 3; i++) sums[block + i] += data[at + i] - light;
    sums[block + 3]++;
  }
  return (x: number, y: number, channel: number) => {
    const block = (Math.floor(y / BLOCK) * columns + Math.floor(x / BLOCK)) * 4;
    return sums[block + channel] / sums[block + 3];
  };
}

export function deepfry(data: Uint8ClampedArray, width: number, height: number, { x: cx, y: cy, inner, outer, strength }: Fry): void {
  const source = data.slice(), color = blockColors(source, width, height), power = strength / 100;
  const warmth = [26, 4, -24];
  let noise = 1;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    noise = noise * 16807 % 2147483647;
    const part = heat(Math.hypot(x - cx, y - cy), inner, outer) * power;
    if (part === 0) continue;
    const at = (y * width + x) * 4, light = luma(source, at);
    const around = (luma(source, x ? at - 4 : at) + luma(source, x < width - 1 ? at + 4 : at) + luma(source, y ? at - width * 4 : at) + luma(source, y < height - 1 ? at + width * 4 : at)) / 4;
    const sharp = light + (light - around) * 4, bright = (sharp - 118) * 1.9 + 128 + (noise / 2147483647 - 0.5) * 46;
    for (let i = 0; i < 3; i++) {
      const tint = (source[at + i] - light) * 0.4 + color(x, y, i) * 0.6;
      data[at + i] = source[at + i] + (bright + tint * 3.4 + warmth[i] - source[at + i]) * part;
    }
  }
}
