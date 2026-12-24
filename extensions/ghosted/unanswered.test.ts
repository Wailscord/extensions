import { expect, test } from "vitest";
import { readDuration } from "./duration";
import { isUnanswered, nextChange, type Conversation, type Rules } from "./unanswered";

const HOUR = 3_600_000;
const rules: Rules = { me: "me", now: 100 * HOUR, groups: true, bots: false, showAfter: 0, hideAfter: 0, dismissed: {} };
const chat = (change: Partial<NonNullable<Conversation["lastMessage"]>> = {}, group = false): Conversation => ({ id: "c", group, lastMessage: { id: "m", authorId: "you", bot: false, at: 50 * HOUR, reacted: false, ...change } });

test("a ghost appears only for an unanswered message", () => {
  expect(isUnanswered(chat(), rules)).toBe(true);
  expect(isUnanswered(chat({ authorId: "me" }), rules)).toBe(false);
  expect(isUnanswered(chat({ reacted: true }), rules)).toBe(false);
  expect(nextChange(chat({ reacted: true }), { ...rules, showAfter: 90 * HOUR })).toBeUndefined();
  expect(isUnanswered({ id: "c", group: false }, rules)).toBe(false);
});

test("bots, groups, old messages and dismissed ones follow the settings", () => {
  expect(isUnanswered(chat({ bot: true }), rules)).toBe(false);
  expect(isUnanswered(chat({ bot: true }), { ...rules, bots: true })).toBe(true);
  expect(isUnanswered(chat({}, true), { ...rules, groups: false })).toBe(false);
  expect(isUnanswered(chat(), { ...rules, hideAfter: 24 * HOUR })).toBe(false);
  expect(isUnanswered(chat(), { ...rules, dismissed: { c: "m" } })).toBe(false);
  expect(isUnanswered(chat({ id: "newer" }), { ...rules, dismissed: { c: "m" } })).toBe(true);
});

test("the ghost appears and disappears when its time comes", () => {
  const timed = { ...rules, showAfter: 2 * HOUR, hideAfter: 5 * HOUR };
  const at = (age: number) => chat({ at: rules.now - age });
  expect(isUnanswered(at(HOUR), timed)).toBe(false);
  expect(nextChange(at(HOUR), timed)).toBe(HOUR);
  expect(isUnanswered(at(2 * HOUR), timed)).toBe(true);
  expect(nextChange(at(2 * HOUR), timed)).toBe(3 * HOUR + 1);
  expect(isUnanswered(at(5 * HOUR + 1), timed)).toBe(false);
  expect(nextChange(at(5 * HOUR + 1), timed)).toBeUndefined();
  expect(nextChange(at(2 * HOUR), rules)).toBeUndefined();
  expect(nextChange(chat({ authorId: "me" }), timed)).toBeUndefined();
});

test.each([
  ["30m", HOUR / 2], ["2 hours", 2 * HOUR], ["1h30m", 1.5 * HOUR], ["1 day 6h", 30 * HOUR], ["1 day, 2 hours and 30 mins", 26.5 * HOUR], ["1.5h", 1.5 * HOUR], ["1,5 h", 1.5 * HOUR],
  ["90 SEC", HOUR / 40], ["2 weeks", 336 * HOUR], ["24", 24 * HOUR], [24, 24 * HOUR], [0, 0], ["", 0], [undefined, 0], ["soon", 0], ["5 monkeys", 0], ["2h later", 0], ["-3h", 0],
])("%j lasts %d ms", (text, length) => {
  expect(readDuration(text)).toBe(length);
});
