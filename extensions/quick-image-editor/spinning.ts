import { background, fitted, turnDelay, turnFrames, type Fill, type Loop } from "./loop";

export const AXES = ["sideways", "forward"] as const;

export interface SpinningOptions {
  spin: typeof AXES[number];
  seconds: number;
  size: number;
  fill: Fill;
}

export const SPINNING: SpinningOptions = { spin: "sideways", seconds: 2, size: 256, fill: "transparent" };

export function squeeze(frame: number, count: number): number {
  const width = Math.cos(2 * Math.PI * frame / count);
  return Math.abs(width) < 0.02 ? 0.02 : width;
}

export const spinning: Loop<SpinningOptions> = {
  suffix: "spinning",
  size: ({ size }, { width, height }) => fitted(width, height, size),
  frames: ({ seconds }) => turnFrames(seconds),
  delay: ({ seconds }) => turnDelay(seconds),
  painter({ image }, size, { spin, seconds, fill }, chat) {
    const { width, height } = size, count = turnFrames(seconds);
    return (context, frame) => {
      const part = squeeze(frame, count);
      background(context, size, fill, chat);
      context.save();
      context.imageSmoothingQuality = "high";
      context.translate(width / 2, height / 2);
      context.scale(spin === "sideways" ? part : 1, spin === "forward" ? part : 1);
      context.drawImage(image, -width / 2, -height / 2, width, height);
      context.restore();
    };
  },
};
