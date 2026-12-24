export interface Fry {
  x: number;
  y: number;
  inner: number;
  outer: number;
  strength: number;
}

const BLOCK = 8, DRAWN_AT = 720;

export function heat(distance: number, inner: number, outer: number): number {
  if (outer <= inner) return distance > inner ? 1 : 0;
  const part = Math.min(1, Math.max(0, (distance - inner) / (outer - inner)));
  return part * part * (3 - 2 * part);
}

const luma = (data: Uint8ClampedArray, at: number) => 0.3 * data[at] + 0.59 * data[at + 1] + 0.11 * data[at + 2];

function blockColors(data: Uint8ClampedArray, width: number, height: number, size: number) {
  const columns = Math.ceil(width / size), sums = new Float32Array(columns * Math.ceil(height / size) * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const at = (y * width + x) * 4, block = (Math.floor(y / size) * columns + Math.floor(x / size)) * 4, light = luma(data, at);
    for (let i = 0; i < 3; i++) sums[block + i] += data[at + i] - light;
    sums[block + 3]++;
  }
  return (x: number, y: number, channel: number) => {
    const block = (Math.floor(y / size) * columns + Math.floor(x / size)) * 4;
    return sums[block + channel] / sums[block + 3];
  };
}

function noise(x: number, y: number): number {
  let value = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  value = Math.imul(value ^ value >>> 13, 1274126177);
  return ((value ^ value >>> 16) >>> 0) / 2 ** 32 - 0.5;
}

export function deepfry(data: Uint8ClampedArray, width: number, height: number, { x: cx, y: cy, inner, outer, strength }: Fry): void {
  const grain = Math.max(1, Math.max(width, height) / DRAWN_AT), step = Math.round(grain), power = strength / 100;
  const source = data.slice(), color = blockColors(source, width, height, Math.round(BLOCK * grain)), warmth = [26, 4, -24];
  const lightAt = (x: number, y: number) => luma(source, (Math.min(height - 1, Math.max(0, y)) * width + Math.min(width - 1, Math.max(0, x))) * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const part = heat(Math.hypot(x - cx, y - cy), inner, outer) * power;
    if (part === 0) continue;
    const at = (y * width + x) * 4, light = luma(source, at);
    const around = (lightAt(x - step, y) + lightAt(x + step, y) + lightAt(x, y - step) + lightAt(x, y + step)) / 4;
    const sharp = light + (light - around) * 4, bright = (sharp - 118) * 1.9 + 128 + noise(Math.floor(x / grain), Math.floor(y / grain)) * 46;
    for (let i = 0; i < 3; i++) {
      const tint = (source[at + i] - light) * 0.4 + color(x, y, i) * 0.6;
      data[at + i] = source[at + i] + (bright + tint * 3.4 + warmth[i] - source[at + i]) * part;
    }
  }
}
