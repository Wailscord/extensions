import { expect, test } from "vitest";
import { parseTime } from "./parse";

const now = Date.parse("2026-03-10T12:00:00Z");
const first = (text: string, at = now) => parseTime(text, "en-US", at)[0];
const iso = (text: string, at = now) => {
  const found = first(text, at);
  return found && new Date(Number(found.timestamp) * 1000).toISOString().slice(0, 16);
};

test.each([
  ["24m", 24 * 60], ["2 hours", 7200], ["1h 30m", 5400], ["1h30m", 5400], ["1 hour and 5 mins", 3900], ["1.5h", 5400], ["+ 10 min", 600],
  ["-3d", -259_200], ["2 weeks", 1_209_600], ["in 1h 30m", 5400], ["1h 30m ago", -5400], ["2HRS", 7200], ["1d, 2h", 93_600],
])("%s is a duration", (text, seconds) => {
  expect(Number(first(text)?.timestamp)).toBe(now / 1000 + seconds);
});

test("shows seconds only if the text has some", () => {
  expect(first("90s").format).toBe("S");
  expect(first("24m").format).toBe("s");
});

test.each([
  ["UTC 02:45", "2026-03-11T02:45"], ["utc 13:00", "2026-03-10T13:00"], ["0300 GMT+2", "2026-03-11T01:00"], ["GMT+2 0300", "2026-03-11T01:00"],
  ["Europe/Berlin 15:00", "2026-03-10T14:00"], ["15:00 europe/berlin", "2026-03-10T14:00"], ["3pm America/New_York", "2026-03-10T19:00"],
  ["12am UTC", "2026-03-11T00:00"], ["12 pm UTC", "2026-03-10T12:00"], ["UTC+5:30 18:00", "2026-03-10T12:30"], ["18:00 UTC+0530", "2026-03-10T12:30"],
  ["UTC-3 10", "2026-03-10T13:00"], ["America/Argentina/Buenos_Aires 10:00", "2026-03-10T13:00"], ["15 UTC", "2026-03-10T15:00"],
])("%s is the next such time", (text, expected) => {
  expect(iso(text)).toBe(expected);
});

test("a time that has passed is offered for tomorrow and today", () => {
  const found = parseTime("UTC 02:45", "en-US", now);
  expect(new Set(found.map(({ timestamp }) => Number(timestamp)))).toEqual(new Set([Date.parse("2026-03-11T02:45Z") / 1000, Date.parse("2026-03-10T02:45Z") / 1000]));
  expect(parseTime("UTC 13:00", "en-US", now)).toHaveLength(5);
});

test("follows the clock change", () => {
  const eve = Date.parse("2026-03-28T20:00:00Z");
  expect(iso("Europe/Berlin 20:00", eve)).toBe("2026-03-29T18:00");
  expect(iso("Europe/Berlin 02:30", eve)).toBe("2026-03-29T01:30");
});

test.each(["", "24", "24x", "5 monkeys", "2 months", "hours", "in 5m ago", "-5m ago", "UTC", "UTC 25:00", "UTC 12:60", "13pm UTC", "0am UTC", "Mars/Base 10:00",
  "GMT+15 10:00", "UTC+1015", "tomorrow", "1h 30", `${"9".repeat(40)}w`, "1m".repeat(40)])("%j is nothing", (text) => {
  expect(parseTime(text, "en-US", now)).toEqual([]);
});

test("a long text without a match ends quickly", () => {
  const start = performance.now();
  parseTime(`${"1 m ".repeat(15)}x`, "en-US", now);
  parseTime("1".repeat(63) + "x", "en-US", now);
  expect(performance.now() - start).toBeLessThan(200);
});
