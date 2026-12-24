import { decode, decodeFrames } from "modern-gif";
import { expect, test } from "vitest";
import { animation, encodeGif, type Frame } from "./gif";

const SIZE = 8;

function frame(filled: number, color: [number, number, number, number], delay = 60): Frame {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let i = 0; i < filled; i++) data.set(color, i * 4);
  return { data, delay };
}

const pixel = (data: Uint8ClampedArray, index: number) => [...data.subarray(index * 4, index * 4 + 4)];

test("a GIF keeps its size, speed and transparent background in every frame", async () => {
  const content = await encodeGif(SIZE, SIZE, [frame(20, [250, 0, 0, 255]), frame(10, [0, 0, 250, 255])]);
  const gif = decode(content), frames = decodeFrames(content);
  expect(gif).toMatchObject({ width: SIZE, height: SIZE, looped: true });
  expect(frames.map(({ delay }) => delay)).toEqual([60, 60]);
  expect(pixel(frames[0].data, 1)[0]).toBeGreaterThan(200);
  expect(pixel(frames[0].data, 40)[3]).toBe(0);
  expect(pixel(frames[1].data, 1)[2]).toBeGreaterThan(200);
  expect(pixel(frames[1].data, 15)[3]).toBe(0);
});

test("half transparent edges become solid or empty instead of black", async () => {
  const content = await encodeGif(SIZE, SIZE, [frame(20, [250, 250, 250, 200]), frame(20, [250, 250, 250, 60])]);
  const [first, second] = decodeFrames(content);
  expect(pixel(first.data, 1)[0]).toBeGreaterThan(200);
  expect(pixel(second.data, 1)[3]).toBe(0);
});

test("a full picture after an empty one doesn't get lost", async () => {
  const full = () => frame(SIZE * SIZE, [250, 0, 0, 255]);
  const frames = decodeFrames(await encodeGif(SIZE, SIZE, [full(), full(), frame(10, [250, 0, 0, 255]), full(), full()]));
  for (const i of [0, 1, 3, 4]) expect(pixel(frames[i].data, 60)[3]).toBe(255);
  expect(pixel(frames[2].data, 60)[3]).toBe(0);
});

test("only a GIF with several pictures counts as an animation", async () => {
  expect(animation(await encodeGif(SIZE, SIZE, [frame(4, [9, 9, 9, 255])]))).toBeUndefined();
  expect(animation(await encodeGif(SIZE, SIZE, [frame(4, [9, 9, 9, 255]), frame(5, [9, 9, 9, 255])]))?.frames).toHaveLength(2);
});
