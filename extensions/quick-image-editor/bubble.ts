export interface BubbleOptions {
  side: "above" | "below";
  tail: number;
  length: number;
  height: number;
  fill: "transparent" | "discord";
}

export const BUBBLE: BubbleOptions = { side: "above", tail: 35, length: 40, height: 25, fill: "transparent" };

export function bubbleShape(width: number, height: number, { tail, length, height: share }: BubbleOptions) {
  const depth = height * share / 100;
  const center = width * (0.5 + (tail / 100 - 0.5) * 0.7), half = Math.min(width, height) * 0.06;
  return { depth, radius: width * 0.62, center, half, tip: { x: width * tail / 100, y: Math.min(height, depth + (height - depth) * length / 100) } };
}

export function drawBubble(context: CanvasRenderingContext2D, width: number, height: number, options: BubbleOptions, color: string) {
  const { depth, radius, center, half, tip } = bubbleShape(width, height, options);
  context.save();
  if (options.side === "below") context.setTransform(1, 0, 0, -1, 0, height);
  if (options.fill === "transparent") context.globalCompositeOperation = "destination-out";
  context.fillStyle = options.fill === "transparent" ? "#000" : color;
  context.beginPath();
  context.ellipse(width / 2, 0, radius, depth, 0, 0, Math.PI * 2);
  context.fill();
  const start = depth * 0.5, bend = start + (tip.y - start) * 0.55;
  context.beginPath();
  context.moveTo(center - half, start);
  context.quadraticCurveTo(center - half * 0.6, bend, tip.x, tip.y);
  context.quadraticCurveTo(center + half * 1.1, bend, center + half * 1.6, start);
  context.fill();
  context.restore();
}

export function fitted(width: number, height: number, longest: number) {
  const ratio = Math.min(1, longest / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * ratio)), height: Math.max(1, Math.round(height * ratio)) };
}
