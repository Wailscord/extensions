import { expect, test } from "vitest";
import { moveBeside, moveTo, stepIndex } from "./order";

const order = ["a", "b", "c", "d"];

test("drops an emoji before or after another one", () => {
  expect(moveBeside(order, "d", "b", false)).toEqual(["a", "d", "b", "c"]);
  expect(moveBeside(order, "a", "c", true)).toEqual(["b", "c", "a", "d"]);
});

test("a drop that changes nothing saves nothing", () => {
  expect(moveBeside(order, "b", "b", true)).toBeUndefined();
  expect(moveBeside(order, "b", "a", true)).toBeUndefined();
  expect(moveBeside(order, "b", "c", false)).toBeUndefined();
  expect(moveBeside(order, "x", "a", false)).toBeUndefined();
});

test("a picked emoji takes the place it is moved to", () => {
  expect(moveTo(order, "a", 2)).toEqual(["b", "c", "a", "d"]);
  expect(moveTo(order, "d", 1)).toEqual(["a", "d", "b", "c"]);
  expect(moveTo(order, "b", 99)).toEqual(["a", "c", "d", "b"]);
});

test("arrow keys stay inside the grid", () => {
  expect(stepIndex("ArrowDown", 1, 2, 4)).toBe(3);
  expect(stepIndex("ArrowUp", 1, 2, 4)).toBe(0);
  expect(stepIndex("ArrowRight", 3, 2, 4)).toBe(3);
  expect(stepIndex("Enter", 1, 2, 4)).toBeUndefined();
});
