import { beforeAll, expect, test, vi } from "vitest";
import { BUBBLE, bubbleShape, flipped, withRoom } from "./bubble";
import { CIRCLE, arrowPath, lines } from "./circle";
import { deepfry, heat } from "./deepfry";
import { delayOf, fitted, shrunk, turnDelay, turnFrames } from "./loop";

const SQUARE = { width: 100, height: 100 };

beforeAll(() => { vi.stubGlobal("Path2D", class {}); });

test("the hand presses the picture down while its feet stay on the ground", async () => {
  const { FRAMES, PETPET, handPlace, pictureBox } = await import("./petpet");
  const boxes = Array.from({ length: FRAMES }, (_, i) => pictureBox(i, SQUARE, PETPET));
  expect(new Set(boxes.map(({ top, height }) => Math.round(top + height))).size).toBe(1);
  expect(boxes[5].height).toBeLessThan(boxes[0].height);
  expect(boxes[5].width).toBeGreaterThan(boxes[0].width);
  expect(boxes[1]).toEqual(boxes[9]);
  expect(handPlace(0, SQUARE, { ...PETPET, x: 30, scale: 50 })).toEqual(handPlace(0, SQUARE, PETPET));
  expect(handPlace(0, SQUARE, { ...PETPET, handX: 25 }).x - handPlace(0, SQUARE, PETPET).x).toBeCloseTo(PETPET.size / 4);
});

test("a wide picture keeps its shape", async () => {
  const { PETPET, pictureBox } = await import("./petpet");
  const { width, height } = pictureBox(0, { width: 200, height: 100 }, PETPET);
  expect(width / height).toBeCloseTo(2);
});

test("GIFs never use a delay that browsers slow down", () => {
  expect(delayOf(16)).toBe(60);
  expect(delayOf(1000)).toBe(20);
  for (const seconds of [1, 2.5, 6]) expect(turnFrames(seconds) * turnDelay(seconds) / 1000).toBeCloseTo(seconds, 0);
});

test("the tail starts inside the bubble, reaches its tip and goes away inside the bubble", () => {
  const { center, radius, root, tip, tail } = bubbleShape({ width: 400, height: 300 }, BUBBLE);
  expect(Math.hypot((root.x - center.x) / radius.x, (root.y - center.y) / radius.y)).toBeCloseTo(0.7);
  expect(tip).toEqual({ x: 140, y: 165 });
  expect(tail).toBe(true);
  expect(bubbleShape({ width: 400, height: 300 }, { ...BUBBLE, tailX: 50, tailY: 5 }).tail).toBe(false);
});

test("the bubble stays at the edge when room is added, and the tail stays on the picture", () => {
  const above = withRoom(BUBBLE, 40), below = withRoom(flipped(BUBBLE, "below"), 40);
  expect([above.y, above.tailY]).toEqual([-40, 55]);
  expect([below.y, below.tailY]).toEqual([140, 45]);
  expect(withRoom(above, 0)).toEqual(BUBBLE);
  expect(flipped(below, "above")).toEqual(above);
});

test("arrows stop outside the circle, and one that starts inside is left out", () => {
  const path = arrowPath(SQUARE, CIRCLE, { x: 90, y: 38 });
  expect(path?.end.x).toBeGreaterThan(CIRCLE.x + CIRCLE.width / 2);
  expect(path?.end.x).toBeLessThan(CIRCLE.x + CIRCLE.width / 2 + 6);
  expect(arrowPath(SQUARE, CIRCLE, { x: 32, y: 40 })).toBeUndefined();
});

test("a long caption breaks between words", () => {
  expect(lines("Who is he?", 7, (line) => line.length)).toEqual(["Who is", "he?"]);
  expect(lines("  Extraordinary  ", 5, (line) => line.length)).toEqual(["Extraordinary"]);
});

test("the deep fry leaves the inner circle alone and grows toward the outer one", () => {
  const size = 41, data = new Uint8ClampedArray(size * size * 4).map((_, i) => i % 4 === 3 ? 200 : [150, 110, 90][i % 4]), before = data.slice();
  deepfry(data, size, size, { x: 20.5, y: 20.5, inner: 5, outer: 18, strength: 100 });
  const change = (x: number) => { const at = (20 * size + x) * 4; return Math.abs(data[at + 2] - before[at + 2]); };
  expect([change(20), change(24)]).toEqual([0, 0]);
  expect(change(39)).toBeGreaterThan(change(29));
  expect(data[3]).toBe(200);
  expect([heat(5, 5, 5), heat(6, 5, 5)]).toEqual([0, 1]);
});

test("large photos shrink and small ones stay", () => {
  expect(shrunk(4000, 3000, 1600)).toEqual({ width: 1600, height: 1200 });
  expect(shrunk(100, 50, 1600)).toEqual({ width: 100, height: 50 });
  expect(fitted(100, 50, 256)).toEqual({ width: 256, height: 128 });
});
