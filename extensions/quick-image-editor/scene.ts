import { canvasOf, type Picture, type Size } from "./loop";
import { clear, paint, surface, type Mesh, type Texture } from "./raster";

const SMOOTHING = 2;

export function textureOf({ image, width, height }: Picture, longest: number, square: boolean): Texture {
  const side = Math.min(width, height), from = square ? { width: side, height: side } : { width, height };
  const ratio = Math.min(1, SMOOTHING * longest / Math.max(from.width, from.height));
  const size = { width: Math.max(1, Math.round(from.width * ratio)), height: Math.max(1, Math.round(from.height * ratio)) };
  const { context } = canvasOf(size);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, (width - from.width) / 2, (height - from.height) / 2, from.width, from.height, 0, 0, size.width, size.height);
  return { ...size, data: context.getImageData(0, 0, size.width, size.height).data };
}

export function camera({ width, height }: Size, texture: Texture) {
  const target = surface(width * SMOOTHING, height * SMOOTHING), { canvas, context } = canvasOf(target);
  return (output: CanvasRenderingContext2D, meshes: Mesh[]) => {
    clear(target);
    for (const mesh of meshes) paint(target, mesh, texture);
    context.putImageData(new ImageData(target.color, target.width, target.height), 0, 0);
    output.imageSmoothingQuality = "high";
    output.drawImage(canvas, 0, 0, width, height);
  };
}
