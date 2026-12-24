import { expect, test } from "vitest";
import { anonymousName } from "./names";

test("keeps the file extension", () => {
  const fixed = { method: "fixed", name: "image" };
  expect(anonymousName("My holiday.final.JPG", fixed)).toBe("image.JPG");
  expect(anonymousName("backup.2026.tar.gz", fixed)).toBe("image.tar.gz");
  expect(anonymousName("Makefile", fixed)).toBe("image");
  expect(anonymousName(".env", fixed)).toBe("image.env");
  expect(anonymousName("Mr. Smith", fixed)).toBe("image");
});

test("a hidden file stays hidden", () => {
  expect(anonymousName("SPOILER_ending.png", { method: "timestamp" }, 1234)).toBe("SPOILER_1234.png");
});

test("random names have the chosen length", () => {
  expect(anonymousName("cat.png", { method: "random", length: 12 })).toMatch(/^[0-9a-z]{12}\.png$/);
  expect(anonymousName("cat.png", { method: "random", length: 0 })).toMatch(/^[0-9a-z]{7}\.png$/);
});

test("a fixed name with an ending doesn't double it", () => {
  expect(anonymousName("LICENSE", { method: "fixed", name: "image.png" })).toBe("image");
  expect(anonymousName("cat.jpg", { method: "fixed", name: "image.png" })).toBe("image.jpg");
  expect(anonymousName("cat.jpg", { method: "fixed", name: "v1.2" })).toBe("v1.2.jpg");
});

test("an empty fixed name still gives a name", () => {
  expect(anonymousName("cat.png", { method: "fixed", name: " " })).toBe("file.png");
});
