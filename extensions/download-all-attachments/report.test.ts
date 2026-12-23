import { expect, test } from "vitest";
import { report } from "./report";

test("the notice says how many files are missing", () => {
  expect(report({ folder: "Pictures", saved: 3, failed: 0 })).toBe("Saved 3 files to Pictures");
  expect(report({ folder: "Pictures", saved: 1, failed: 2 })).toBe("Saved 1 of 3 files to Pictures");
  expect(report({ folder: "", saved: 1, failed: 0 })).toBe("Saved 1 file");
});
