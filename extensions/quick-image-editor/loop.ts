export interface Size {
  width: number;
  height: number;
}

export interface Picture extends Size {
  image: CanvasImageSource;
}

export type Fill = "transparent" | "discord" | `#${string}`;

export interface Loop<T> {
  suffix: string;
  size(options: T, picture: Size): Size;
  frames(options: T): number;
  delay(options: T): number;
  painter(picture: Picture, size: Size, options: T, chat: string): (context: CanvasRenderingContext2D, frame: number) => void;
}

export interface Still<T> {
  suffix: string;
  size(options: T, picture: Size): Size;
  draw(context: CanvasRenderingContext2D, picture: Picture, options: T, chat: string): void;
}

const PER_SECOND = 15;

export const delayOf = (perSecond: number) => Math.max(20, Math.round(100 / perSecond) * 10);
export const turnFrames = (seconds: number) => Math.max(12, Math.round(seconds * PER_SECOND));
export const turnDelay = (seconds: number) => delayOf(turnFrames(seconds) / seconds);

export function fitted(width: number, height: number, longest: number): Size {
  const ratio = longest / Math.max(width, height);
  return { width: Math.max(1, Math.round(width * ratio)), height: Math.max(1, Math.round(height * ratio)) };
}

export const shrunk = (width: number, height: number, longest: number): Size => fitted(width, height, Math.min(longest, Math.max(width, height)));

export function canvasOf({ width, height }: Size) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("The system can't draw this picture.");
  return { canvas, context };
}

export function background(context: CanvasRenderingContext2D, { width, height }: Size, fill: Fill, chat: string): void {
  context.clearRect(0, 0, width, height);
  if (fill === "transparent") return;
  context.fillStyle = fill === "discord" ? chat : fill;
  context.fillRect(0, 0, width, height);
}
