import { expect, test } from "vitest";
import { matchPeople } from "./match";

const people = [
  { id: "100000000000000001", username: "zora", global_name: "Anna" },
  { id: "100000000000000002", username: "hanna" },
  { id: "100000000000000003", username: "anton", global_name: null },
];
const names = (query: string, skip: string[] = [], limit = 10) => matchPeople(people, query, new Set(skip), limit).map(({ username }) => username);

test("names that start with the text come first", () => {
  expect(names("an")).toEqual(["zora", "anton", "hanna"]);
  expect(names("AN", [], 1)).toEqual(["zora"]);
});

test("skips people who are already suggested", () => {
  expect(names("an", ["100000000000000001"])).toEqual(["anton", "hanna"]);
});

test("finds a user by ID and nobody without a text", () => {
  expect(names("100000000000000002")).toEqual(["hanna"]);
  expect(names(" ")).toEqual([]);
});
