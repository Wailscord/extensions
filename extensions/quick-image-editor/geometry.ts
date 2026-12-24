import { background, turnDelay, turnFrames, type Fill, type Loop } from "./loop";
import { place, type Placement } from "./raster";
import { camera, textureOf } from "./scene";
import { model, type Shape } from "./shapes3d";

export const SPINS = ["sideways", "forward", "tumble"] as const;

export interface GeometryOptions {
  shape: Shape;
  spin: typeof SPINS[number];
  tilt: number;
  zoom: number;
  seconds: number;
  size: number;
  fill: Fill;
}

export const GEOMETRY: GeometryOptions = { shape: "cube", spin: "sideways", tilt: 20, zoom: 100, seconds: 3, size: 256, fill: "transparent" };

export function turned({ spin, tilt, zoom }: GeometryOptions, part: number): Placement {
  const angle = part * 360;
  return { scale: zoom / 100, turnX: (spin === "sideways" ? 0 : angle) - tilt, turnY: spin === "forward" ? 0 : angle };
}

export const geometry: Loop<GeometryOptions> = {
  suffix: "geometry",
  size: ({ size }) => ({ width: size, height: size }),
  frames: ({ seconds }) => turnFrames(seconds),
  delay: ({ seconds }) => turnDelay(seconds),
  painter(picture, size, options, chat) {
    const shape = model(options.shape), show = camera(size, textureOf(picture, size.width, true)), count = turnFrames(options.seconds);
    return (context, frame) => {
      background(context, size, options.fill, chat);
      show(context, [place(shape, turned(options, frame / count))]);
    };
  },
};
