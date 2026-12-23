import { expect, test } from "vitest";
import { DEFAULTS, withChange } from "./config";
import { Neko, follow } from "./motion";

const bounds = { width: 100, height: 100, size: 20 };

test("the buddy walks toward the cursor, keeps its distance and stays in the window", () => {
  expect(follow({ x: 50, y: 50 }, { x: 90, y: 50 }, 10, 20, bounds)).toMatchObject({ x: 60, y: 50, moving: true, dx: 1 });
  expect(follow({ x: 50, y: 50 }, { x: 75, y: 50 }, 10, 20, bounds)).toMatchObject({ x: 55, moving: true });
  expect(follow({ x: 50, y: 50 }, { x: 60, y: 50 }, 10, 20, bounds)).toMatchObject({ x: 50, moving: false });
  expect(follow({ x: 88, y: 50 }, { x: 100, y: 50 }, 10, 0, bounds).x).toBe(90);
  expect(follow({ x: 50, y: 50 }, { x: 50, y: 50 }, 10, 0, bounds).moving).toBe(false);
});

test("the cat looks where it walks, falls asleep and wakes up first", () => {
  const cat = new Neko(() => 0.01);
  expect(cat.next({ moving: true, dx: 0, dy: -1 })[0]).toBe(1);
  let cell = cat.next({ moving: false, dx: 0, dy: 0 });
  expect(cell).toEqual([3, 3]);
  for (let i = 0; i < 60; i++) cell = cat.next({ moving: false, dx: 0, dy: 0 });
  expect(cell[0]).toBe(2);
  expect(cat.next({ moving: true, dx: 1, dy: 0 })).toEqual([7, 3]);
  for (let i = 0; i < 5; i++) cell = cat.next({ moving: true, dx: 1, dy: 0 });
  expect(cell[0]).toBe(3);
});

test("a change is limited and refuses unknown names", () => {
  expect(withChange(DEFAULTS, { size: 9999, speed: undefined })).toMatchObject({ size: 160, speed: DEFAULTS.speed });
  expect(() => withChange(DEFAULTS, { motion: "fly" as never })).toThrow("Unknown motion");
});
