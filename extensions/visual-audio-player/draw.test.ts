import { expect, test } from "vitest";
import { BARS, barLevels, hexColor, lighter } from "./draw";

test("a mistyped color falls back instead of drawing nothing", () => {
  expect(hexColor("5865F2", "#000000")).toBe("#5865f2");
  expect(hexColor("#fff", "#000000")).toBe("#ffffff");
  for (const wrong of ["", "red", "#12", undefined, "#1234567"]) expect(hexColor(wrong, "#000000")).toBe("#000000");
});

test("a tone shows in one place, low ones left of high ones", () => {
  const place = (hertz: number) => {
    const bins = new Uint8Array(1024);
    bins[Math.round(hertz / (48_000 / 2 / bins.length))] = 255;
    return barLevels(bins, 48_000).indexOf(1);
  };
  expect(place(100)).toBeGreaterThanOrEqual(0);
  expect(place(100)).toBeLessThan(place(1000));
  expect(place(1000)).toBeLessThan(place(8000));
  expect(place(15_000)).toBeLessThan(BARS);
});

test("silence has no bars", () => {
  expect(Math.max(...barLevels(new Uint8Array(1024), 44_100))).toBe(0);
  expect(lighter("#000000", 0.6)).toBe("rgb(153, 153, 153)");
});
