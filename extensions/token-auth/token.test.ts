import { expect, test } from "vitest";
import { cleanToken } from "./token";

test("a copied token loses its quotes and spaces, and nothing else", () => {
  expect(cleanToken(' "abc.DEF-1_2"\n')).toBe("abc.DEF-1_2");
  expect(cleanToken("'abc.def'")).toBe("abc.def");
  expect(cleanToken("abc.def")).toBe("abc.def");
  expect(cleanToken('"abc')).toBe('"abc');
  expect(cleanToken(' "" ')).toBe("");
});
