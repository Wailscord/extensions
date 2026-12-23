import { decode, decodeFrames, encode } from "modern-gif";

export interface Frame {
  data: Uint8ClampedArray<ArrayBuffer>;
  delay: number;
}

const MAX_PIXELS = 12_000_000;

export function solid(data: Uint8ClampedArray): void {
  for (let i = 3; i < data.length; i += 4) data[i] = data[i] < 128 ? 0 : 255;
}

export async function encodeGif(width: number, height: number, frames: Frame[]): Promise<ArrayBuffer> {
  for (const { data } of frames) solid(data);
  return encode({ width, height, frames, maxColors: 255 });
}

export function animation(content: ArrayBuffer) {
  const gif = decode(content), { width, height, frames } = gif;
  if (frames.length < 2) return;
  if (width * height * frames.length > MAX_PIXELS) throw new Error("This GIF is too large to edit.");
  return { width, height, frames: decodeFrames(content, { gif }) };
}
