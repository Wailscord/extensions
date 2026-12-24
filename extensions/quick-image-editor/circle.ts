import { deepfry } from "./deepfry";
import type { Size, Still } from "./loop";

export interface Spot {
  x: number;
  y: number;
}

export type Hex = `#${string}`;

export interface CircleOptions {
  x: number;
  y: number;
  width: number;
  height: number;
  line: number;
  color: Hex;
  arrows: Spot[];
  caption: string;
  captionX: number;
  captionY: number;
  captionSize: number;
  captionColor: Hex;
  fry: boolean;
  inner: number;
  outer: number;
  strength: number;
}

export const ARROWS: Spot[] = [{ x: 74, y: 22 }, { x: 72, y: 62 }, { x: 8, y: 92 }, { x: 40, y: 4 }, { x: 94, y: 40 }];

export const CIRCLE: CircleOptions = {
  x: 30, y: 38, width: 32, height: 40, line: 2, color: "#ff0000", arrows: ARROWS.slice(0, 2),
  caption: "Who is he?", captionX: 60, captionY: 86, captionSize: 14, captionColor: "#ff0000",
  fry: false, inner: 25, outer: 60, strength: 80,
};

const FONT = '900 100px Impact, "Arial Black", "Helvetica Neue", sans-serif';

export function arrowPath({ width, height }: Size, options: CircleOptions, from: Spot) {
  const center = { x: width * options.x / 100, y: height * options.y / 100 }, start = { x: width * from.x / 100, y: height * from.y / 100 };
  const line = Math.max(width, height) * options.line / 100, dx = start.x - center.x, dy = start.y - center.y;
  const reach = Math.hypot(dx / (width * options.width / 200 + line * 1.6), dy / (height * options.height / 200 + line * 1.6));
  if (reach <= 1) return;
  const end = { x: center.x + dx / reach, y: center.y + dy / reach }, length = Math.hypot(start.x - end.x, start.y - end.y);
  const bend = { x: (start.x + end.x) / 2 - (start.y - end.y) * 0.14, y: (start.y + end.y) / 2 + (start.x - end.x) * 0.14 };
  const angle = Math.atan2(bend.y - end.y, bend.x - end.x), head = Math.min(length * 0.6, Math.max(line * 5, length * 0.28));
  const barbs = [-0.62, 0.62].map((turn) => ({ x: end.x + Math.cos(angle + turn) * head, y: end.y + Math.sin(angle + turn) * head }));
  return { start, bend, end, barbs };
}

function drawMarks(context: CanvasRenderingContext2D, size: Size, options: CircleOptions) {
  const { width, height } = size;
  context.lineWidth = Math.max(1, Math.max(width, height) * options.line / 100);
  context.lineCap = context.lineJoin = "round";
  context.strokeStyle = options.color;
  context.beginPath();
  context.ellipse(width * options.x / 100, height * options.y / 100, width * options.width / 200, height * options.height / 200, 0, 0, Math.PI * 2);
  context.stroke();
  for (const from of options.arrows) {
    const path = arrowPath(size, options, from);
    if (!path) continue;
    const { start, bend, end, barbs } = path;
    context.beginPath();
    context.moveTo(start.x, start.y);
    context.quadraticCurveTo(bend.x, bend.y, end.x, end.y);
    context.moveTo(barbs[0].x, barbs[0].y);
    context.lineTo(end.x, end.y);
    context.lineTo(barbs[1].x, barbs[1].y);
    context.stroke();
  }
}

export function lines(text: string, longest: number, measure: (line: string) => number): string[] {
  const rows: string[] = [];
  for (const word of text.trim().split(/\s+/)) {
    const joined = rows.length ? `${rows[rows.length - 1]} ${word}` : word;
    if (rows.length && measure(joined) <= longest) rows[rows.length - 1] = joined;
    else rows.push(word);
  }
  return rows;
}

export function captionLayout(context: CanvasRenderingContext2D, { width, height }: Size, { caption, captionSize }: CircleOptions) {
  const pixels = Math.max(width, height) * captionSize / 100;
  context.font = FONT;
  const measure = (line: string) => context.measureText(line).width * pixels / 100;
  const rows = lines(caption, width * 0.95, measure);
  return { pixels, rows, width: Math.max(...rows.map(measure)), height: rows.length * pixels };
}

function drawCaption(context: CanvasRenderingContext2D, size: Size, options: CircleOptions) {
  const { pixels, rows } = captionLayout(context, size, options);
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.lineWidth = 16;
  context.strokeStyle = "#000000";
  context.fillStyle = options.captionColor;
  rows.forEach((row, i) => {
    context.save();
    context.translate(size.width * options.captionX / 100, size.height * options.captionY / 100 + (i - (rows.length - 1) / 2) * pixels);
    context.scale(pixels / 100, pixels / 100);
    context.strokeText(row, 0, 0);
    context.fillText(row, 0, 0);
    context.restore();
  });
}

export const circle: Still<CircleOptions> = {
  suffix: "circle",
  size: (_, { width, height }) => ({ width, height }),
  draw(context, picture, options) {
    const { width, height, image } = picture, longest = Math.max(width, height);
    context.drawImage(image, 0, 0, width, height);
    if (options.fry) {
      const pixels = context.getImageData(0, 0, width, height);
      deepfry(pixels.data, width, height, { x: width * options.x / 100, y: height * options.y / 100, inner: longest * options.inner / 100, outer: longest * options.outer / 100, strength: options.strength });
      context.putImageData(pixels, 0, 0);
    }
    context.save();
    drawMarks(context, picture, options);
    if (options.caption.trim()) drawCaption(context, picture, options);
    context.restore();
  },
};
