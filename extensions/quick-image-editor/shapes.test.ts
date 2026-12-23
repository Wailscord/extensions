import { beforeAll, expect, test, vi } from "vitest";
import { BUBBLE, bubbleShape, fitted } from "./bubble";

beforeAll(() => { vi.stubGlobal("Path2D", class {}); });

test("the hand presses the picture down while its feet stay on the ground", async () => {
  const { FRAMES, PETPET, pictureBox } = await import("./petpet");
  const boxes = Array.from({ length: FRAMES }, (_, i) => pictureBox(i, 1, PETPET));
  expect(new Set(boxes.map(({ top, height }) => Math.round(top + height))).size).toBe(1);
  expect(boxes[5].height).toBeLessThan(boxes[0].height);
  expect(boxes[5].width).toBeGreaterThan(boxes[0].width);
  expect(boxes[1]).toEqual(boxes[9]);
});

test("a wide picture keeps its shape", async () => {
  const { PETPET, pictureBox } = await import("./petpet");
  const { width, height } = pictureBox(0, 2, PETPET);
  expect(width / height).toBeCloseTo(2);
});

test("GIFs never use a delay that browsers slow down", async () => {
  const { delayOf } = await import("./petpet");
  expect(delayOf(16)).toBe(60);
  expect(delayOf(1000)).toBe(20);
});

test("the tail starts inside the bubble and ends inside the picture", () => {
  for (const tail of [0, 35, 100]) for (const length of [0, 100]) for (const height of [10, 60]) {
    const { depth, center, half, tip } = bubbleShape(400, 300, { ...BUBBLE, tail, length, height });
    expect(tip.x).toBe(tail * 4);
    expect(tip.y).toBeGreaterThanOrEqual(depth);
    expect(tip.y).toBeLessThanOrEqual(300);
    expect(center - half).toBeGreaterThan(0);
    expect(center + half * 1.6).toBeLessThan(400);
  }
});

test("large photos shrink and small ones stay", () => {
  expect(fitted(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
  expect(fitted(100, 50, 1600)).toEqual({ width: 100, height: 50 });
});
