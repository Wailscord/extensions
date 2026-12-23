import { expect, test } from "vitest";
import { parseMetadata, searchFonts, stack, stylesheet } from "./fonts";

const text = `)]}'\n${JSON.stringify({ familyMetadataList: [
  { family: "Lobster", category: "Display", popularity: 9, fonts: { 400: {} }, axes: [] },
  { family: "Inter", category: "Sans Serif", popularity: 1, fonts: { 400: {} }, axes: [{ tag: "wght", min: 100, max: 650 }] },
  { family: "Noto Serif Inter", category: "Serif", popularity: 5, fonts: { 400: {}, 700: {}, "700i": {} }, axes: [] },
] })}`;

test("the font list keeps the weights a font has, most popular first", () => {
  expect(parseMetadata(text).map(({ family, weights }) => [family, weights])).toEqual([["Inter", [400, 500, 600]], ["Noto Serif Inter", [400, 700]], ["Lobster", [400]]]);
});

test("names that start with the query come first", () => {
  expect(searchFonts(parseMetadata(text), " inter", 9).map(({ family }) => family)).toEqual(["Inter", "Noto Serif Inter"]);
  expect(searchFonts(parseMetadata(text), "", 1)).toHaveLength(1);
});

test("the address and the font list survive special names", () => {
  expect(stylesheet({ family: "Noto Serif", weights: [400, 700] })).toBe("https://fonts.googleapis.com/css2?family=Noto+Serif%3Awght%40400%3B700&display=swap");
  expect(stack({ family: "Roboto Mono", category: "Monospace" })).toBe('"Roboto Mono", monospace');
});
