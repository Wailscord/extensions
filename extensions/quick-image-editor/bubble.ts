import { canvasOf, type Fill, type Size, type Still } from "./loop";

export interface BubbleOptions {
  side: "above" | "below";
  x: number;
  y: number;
  width: number;
  height: number;
  tailX: number;
  tailY: number;
  fill: Fill;
  room: number;
  roomFill: "repeat" | `#${string}`;
}

export const BUBBLE: BubbleOptions = { side: "above", x: 50, y: 0, width: 124, height: 50, tailX: 35, tailY: 55, fill: "transparent", room: 0, roomFill: "repeat" };

export const roomOf = (height: number, { room }: BubbleOptions) => Math.round(height * room / 100);

export function flipped(options: BubbleOptions, side: BubbleOptions["side"]): BubbleOptions {
  return side === options.side ? options : { ...options, side, y: 100 - options.y, tailY: 100 - options.tailY };
}

export function withRoom(options: BubbleOptions, room: number): BubbleOptions {
  const moved = options.side === "above" ? options.room - room : room - options.room;
  return { ...options, room, y: options.y + moved };
}

export function bubbleShape({ width, height }: Size, { x, y, width: wide, height: high, tailX, tailY }: BubbleOptions) {
  const center = { x: width * x / 100, y: height * y / 100 }, radius = { x: width * wide / 200, y: height * high / 200 };
  const tip = { x: width * tailX / 100, y: height * tailY / 100 };
  const reach = Math.hypot((tip.x - center.x) / radius.x, (tip.y - center.y) / radius.y);
  const root = { x: center.x + (tip.x - center.x) * 0.7 / Math.max(reach, 0.7), y: center.y + (tip.y - center.y) * 0.7 / Math.max(reach, 0.7) };
  return { center, radius, tip, root, tail: reach > 1 };
}

function drawTail(context: CanvasRenderingContext2D, size: Size, { tip, root }: ReturnType<typeof bubbleShape>) {
  const half = Math.min(size.width, size.height) * 0.075, length = Math.hypot(tip.x - root.x, tip.y - root.y);
  const across = { x: -(tip.y - root.y) / length * half, y: (tip.x - root.x) / length * half };
  const bend = { x: root.x + (tip.x - root.x) * 0.55, y: root.y + (tip.y - root.y) * 0.55 };
  context.beginPath();
  context.moveTo(root.x - across.x, root.y - across.y);
  context.quadraticCurveTo(bend.x - across.x * 0.6, bend.y - across.y * 0.6, tip.x, tip.y);
  context.quadraticCurveTo(bend.x + across.x * 0.6, bend.y + across.y * 0.6, root.x + across.x, root.y + across.y);
  context.fill();
}

export const bubble: Still<BubbleOptions> = {
  suffix: "bubble",
  size: (options, { width, height }) => ({ width, height: height + roomOf(height, options) }),
  draw(context, picture, options, chat) {
    const { width, height, image } = picture, room = roomOf(height, options), top = options.side === "above" ? room : 0;
    if (room > 0 && options.roomFill === "repeat") {
      const { canvas, context: edge } = canvasOf({ width, height: 1 });
      edge.drawImage(image, 0, options.side === "above" ? 0 : 1 - height, width, height);
      context.drawImage(canvas, 0, 0, width, 1, 0, options.side === "above" ? 0 : height, width, room);
    } else if (room > 0) {
      context.fillStyle = options.roomFill;
      context.fillRect(0, options.side === "above" ? 0 : height, width, room);
    }
    context.drawImage(image, 0, top, width, height);
    const shape = bubbleShape(picture, options), { center, radius } = shape;
    context.save();
    context.translate(0, top);
    if (options.fill === "transparent") context.globalCompositeOperation = "destination-out";
    context.fillStyle = options.fill === "transparent" ? "#000" : options.fill === "discord" ? chat : options.fill;
    context.beginPath();
    context.ellipse(center.x, center.y, radius.x, radius.y, 0, 0, Math.PI * 2);
    context.fill();
    if (shape.tail) drawTail(context, picture, shape);
    context.restore();
  },
};
