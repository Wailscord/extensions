import { expect, test } from "vitest";
import { rankOf } from "./ranks";

const now = Date.parse("2026-12-24T00:00:00Z");

test("the rank grows with the friendship", () => {
  expect(["2026-12-23", "2026-11-20", "2026-01-10", "2025-12-24", "2020-01-01"].map((since) => rankOf(since, now)?.name))
    .toEqual(["Sprout", "Blooming", "Fighter", "Star", "Besties"]);
});

test("an unknown or future start has no rank", () => {
  expect(rankOf(undefined, now)).toBeUndefined();
  expect(rankOf("2027-01-01", now)).toBeUndefined();
});
