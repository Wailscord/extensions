import { expect, test } from "vitest";
import { emojiMarkdown } from "./markdown";

test("custom emoji copy with their ID, and animated ones with an a", () => {
  expect(emojiMarkdown({ id: "1026533070955872337", name: "blobcatcozy" })).toBe("<:blobcatcozy:1026533070955872337>");
  expect(emojiMarkdown({ id: "1026533070955872337", name: "party", animated: true }, "ignored")).toBe("<a:party:1026533070955872337>");
});

test("standard emoji copy as the character or as their name", () => {
  expect(emojiMarkdown({ id: null, name: "\u{1F47D}" })).toBe("\u{1F47D}");
  expect(emojiMarkdown({ id: null, name: "\u{1F47D}" }, "alien")).toBe(":alien:");
});
