import { drawHand } from "./hand";
import { delayOf, type Loop, type Size } from "./loop";

export interface PetpetOptions {
  speed: number;
  size: number;
  scale: number;
  x: number;
  y: number;
  handX: number;
  handY: number;
  handScale: number;
}

export const FRAMES = 10;
export const PETPET: PetpetOptions = { speed: 16, size: 128, scale: 100, x: 0, y: 0, handX: 0, handY: 0, handScale: 100 };

const pressOf = (frame: number) => (frame < FRAMES / 2 ? frame : FRAMES - frame) / (FRAMES / 2);

export function pictureBox(frame: number, { width: wide, height: high }: Size, { size, scale, x, y }: PetpetOptions) {
  const press = pressOf(frame), base = 0.8 * scale / 100, aspect = wide / high;
  const width = base * Math.min(1, aspect) * (1 + press * 0.13), height = base * Math.min(1, 1 / aspect) * (1 - press * 0.31);
  return {
    left: size * (0.5 - width / 2 + 0.03 + x / 100), top: size * (0.94 - height + y / 100),
    width: size * width, height: size * height,
  };
}

export function handPlace(frame: number, picture: Size, options: PetpetOptions) {
  const press = pressOf(frame), { size, handX, handY, handScale } = options;
  const top = pictureBox(frame, picture, { ...options, scale: 100, x: 0, y: 0 }).top;
  return { x: size * (0.12 + press * 0.02 + handX / 100), y: top + size * (handY / 100 - 0.08), scale: size * 0.0088 * handScale / 100, turn: -press * 0.12 };
}

export const petpet: Loop<PetpetOptions> = {
  suffix: "headpat",
  size: ({ size }) => ({ width: size, height: size }),
  frames: () => FRAMES,
  delay: ({ speed }) => delayOf(speed),
  painter: (picture, { width, height }, options) => (context, frame) => {
    const own = { ...options, size: width }, box = pictureBox(frame, picture, own);
    context.clearRect(0, 0, width, height);
    context.imageSmoothingQuality = "high";
    context.drawImage(picture.image, box.left, box.top, box.width, box.height);
    drawHand(context, handPlace(frame, picture, own));
  },
};
