import { drawHand } from "./hand";

export interface PetpetOptions {
  speed: number;
  size: number;
  scale: number;
  x: number;
  y: number;
}

export const FRAMES = 10;
export const PETPET: PetpetOptions = { speed: 16, size: 128, scale: 100, x: 0, y: 0 };

export const delayOf = (speed: number) => Math.max(20, Math.round(100 / speed) * 10);

const pressOf = (frame: number) => (frame < FRAMES / 2 ? frame : FRAMES - frame) / (FRAMES / 2);

export function pictureBox(frame: number, aspect: number, { size, scale, x, y }: PetpetOptions) {
  const press = pressOf(frame), base = 0.8 * scale / 100;
  const width = base * Math.min(1, aspect) * (1 + press * 0.13), height = base * Math.min(1, 1 / aspect) * (1 - press * 0.31);
  return {
    left: size * (0.5 - width / 2 + 0.03 + x / 100), top: size * (0.94 - height + y / 100),
    width: size * width, height: size * height,
  };
}

export function drawPetpet(context: CanvasRenderingContext2D, picture: HTMLImageElement, frame: number, options: PetpetOptions) {
  const { size } = options, aspect = picture.naturalWidth / picture.naturalHeight || 1, box = pictureBox(frame, aspect, options);
  context.clearRect(0, 0, size, size);
  context.imageSmoothingQuality = "high";
  context.drawImage(picture, box.left, box.top, box.width, box.height);
  drawHand(context, size, pictureBox(frame, aspect, { ...options, x: 0, y: 0 }).top, pressOf(frame));
}
