import { expect, test } from "vitest";
import { addCategory, categoryOf, move, pin, unpin, type Category } from "./pins";

const categories: Category[] = [{ id: "a", name: "Friends", channels: ["1", "2", "3"] }, { id: "b", name: "Work", channels: [] }];

test("the first pin creates a category", () => {
  expect(pin([], "9")).toEqual([{ id: "pinned", name: "Pinned", channels: ["9"] }]);
});

test("a conversation is in one category at a time", () => {
  const moved = pin(categories, "2", "b");
  expect(moved.map(({ channels }) => channels)).toEqual([["1", "3"], ["2"]]);
  expect(categoryOf(moved, "2")?.name).toBe("Work");
  expect(unpin(moved, "2")[1]?.channels).toEqual([]);
  expect(() => pin(categories, "2", "gone")).toThrow("Unknown category");
});

test("moving stops at the ends", () => {
  expect(move(categories, "2", -1)[0]?.channels).toEqual(["2", "1", "3"]);
  expect(move(categories, "3", 1)[0]?.channels).toEqual(["1", "2", "3"]);
});

test("a category needs a name", () => {
  expect(() => addCategory([], "  ")).toThrow("name");
});
