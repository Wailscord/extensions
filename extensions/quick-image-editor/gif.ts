import { decode, decodeFrames, encode } from "modern-gif";

export interface Frame {
  data: Uint8ClampedArray<ArrayBuffer>;
  delay: number;
}

const MAX_PIXELS = 12_000_000;

export function simplify(data: Uint8ClampedArray): boolean {
  let open = false;
  for (let i = 0; i < data.length; i += 4) {
    for (let channel = i; channel < i + 3; channel++) data[channel] = data[channel] & 248 | data[channel] >> 5;
    data[i + 3] = data[i + 3] < 128 ? 0 : 255;
    open ||= data[i + 3] === 0;
  }
  return open;
}

export async function encodeGif(width: number, height: number, frames: Frame[]): Promise<ArrayBuffer> {
  let open = false;
  for (const { data } of frames) open = simplify(data) || open;
  if (open) for (const { data } of frames) data[3] = 0;
  return encode({ width, height, frames, maxColors: 255 });
}

export function animation(content: ArrayBuffer) {
  const gif = decode(content), { width, height, frames } = gif;
  if (frames.length < 2) return;
  if (width * height * frames.length > MAX_PIXELS) throw new Error("This GIF is too large to edit.");
  return { width, height, frames: decodeFrames(content, { gif }) };
}
