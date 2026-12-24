import { useEffect, useRef, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import type { Size } from "./loop";

export interface Part {
  id: string;
  label: string;
  look?: "box" | "round" | "ring" | "dot" | "bar";
  x: number;
  y: number;
  width?: number;
  height?: number;
  move?(x: number, y: number): void;
  resize?(width: number, height: number): void;
}

type Pull = (x: number, y: number) => void;

const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
const STEPS: Record<string, [x: number, y: number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const SMALLEST = 0.04;

const percent = (value: number) => `${value * 100}%`;
const inside = (value: number) => percent(Math.min(1, Math.max(0, value)));

function pulling(start: () => Pull | undefined) {
  let pull: { apply: Pull; pointer: number; x: number; y: number; box: DOMRect } | undefined;
  const end = (event: PointerEvent<HTMLElement>) => { if (event.pointerId === pull?.pointer) pull = undefined; };
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (pull) return event.stopPropagation();
      const apply = start(), box = event.currentTarget.closest(".quick-image-editor-stage")?.getBoundingClientRect();
      if (!apply || !box || event.button !== 0) return;
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      pull = { apply, pointer: event.pointerId, x: event.clientX, y: event.clientY, box };
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      if (pull?.pointer === event.pointerId) pull.apply((event.clientX - pull.x) / pull.box.width, (event.clientY - pull.y) / pull.box.height);
    },
    onPointerUp: end,
    onPointerCancel: end,
  };
}

function usePull(start: () => Pull | undefined) {
  const latest = useRef(start);
  latest.current = start;
  const handlers = useRef<ReturnType<typeof pulling>>(null);
  return handlers.current ??= pulling(() => latest.current());
}

function usePart({ x, y, width = 0, height = 0, move, resize }: Part) {
  const pull = usePull(() => move && ((dx, dy) => move(x + dx, y + dy)));
  const onKeyDown = (event: KeyboardEvent) => {
    const step = STEPS[event.key], far = event.shiftKey ? 0.05 : 0.01;
    const factor = { "+": 1.05, "=": 1.05, "-": 1 / 1.05 }[event.key];
    if (step && move) move(x + step[0] * far, y + step[1] * far);
    else if (factor && resize) resize(width * factor, height * factor);
    else return;
    event.preventDefault();
  };
  return { ...pull, onKeyDown, role: "button", tabIndex: 0 };
}

function Corner({ part, sides: [across, down] }: { part: Part; sides: readonly [number, number] }) {
  const { x, y, width = 0, height = 0, resize } = part;
  const pull = usePull(() => resize && ((dx, dy) => resize(Math.max(Math.min(SMALLEST, width), width + 2 * across * dx), Math.max(Math.min(SMALLEST, height), height + 2 * down * dy))));
  return <span className="quick-image-editor-corner" aria-hidden data-diagonal={across === down ? "down" : "up"} {...pull}
    style={{ left: inside(x + across * width / 2), top: inside(y + down * height / 2) }} />;
}

function Area({ part }: { part: Part }) {
  const { label, look = "box", x, y, width = 0, height = 0, move } = part, pull = usePart(part);
  return <div className="quick-image-editor-area" data-look={look} aria-hidden={!move || undefined} {...move ? { ...pull, "aria-label": label, title: label } : {}}
    style={{ left: percent(x - width / 2), top: percent(y - height / 2), width: percent(width), height: percent(height) }} />;
}

function Dot({ part }: { part: Part }) {
  return <span className="quick-image-editor-dot" data-look={part.look} aria-label={part.label} title={part.label} {...usePart(part)}
    style={{ left: inside(part.x), top: inside(part.y) }} />;
}

const isDot = ({ look }: Part) => look === "dot" || look === "bar";

export interface StageProps {
  size: Size;
  parts: Part[];
  frames: number;
  delay: number;
  draw(context: CanvasRenderingContext2D, frame: number): void;
}

export function Stage({ size: { width, height }, parts, frames, delay, draw }: StageProps) {
  const canvas = useRef<HTMLCanvasElement>(null), frame = useRef(0);
  useEffect(() => {
    const context = canvas.current?.getContext("2d", { willReadFrequently: true });
    if (!context) return;
    const show = () => draw(context, frame.current % frames);
    show();
    if (frames < 2) return;
    const timer = setInterval(() => { frame.current++; show(); }, delay);
    return () => clearInterval(timer);
  }, [draw, frames, delay, width, height]);
  const areas = parts.filter((part) => !isDot(part));
  return <div className="quick-image-editor-stage" style={{ "--aspect": width / height } as CSSProperties}>
    <canvas ref={canvas} className="quick-image-editor-canvas" width={width} height={height} role="img" aria-label="Preview" />
    <div className="quick-image-editor-areas">{areas.map((part) => <Area key={part.id} part={part} />)}</div>
    {areas.map((part) => part.resize && CORNERS.map((sides) => <Corner key={part.id + sides.join()} part={part} sides={sides} />))}
    {parts.filter(isDot).map((part) => <Dot key={part.id} part={part} />)}
  </div>;
}
