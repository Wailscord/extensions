import { expect, test } from "vitest";
import { isUnanswered, type Conversation, type Rules } from "./unanswered";

const HOUR = 3_600_000;
const rules: Rules = { me: "me", now: 100 * HOUR, groups: true, bots: false, hours: 0, dismissed: {} };
const chat = (change: Partial<NonNullable<Conversation["lastMessage"]>> = {}, group = false): Conversation => ({ id: "c", group, lastMessage: { id: "m", authorId: "you", bot: false, at: 50 * HOUR, ...change } });

test("a ghost appears only for an unanswered message", () => {
  expect(isUnanswered(chat(), rules)).toBe(true);
  expect(isUnanswered(chat({ authorId: "me" }), rules)).toBe(false);
  expect(isUnanswered({ id: "c", group: false }, rules)).toBe(false);
});

test("bots, groups, old messages and dismissed ones follow the settings", () => {
  expect(isUnanswered(chat({ bot: true }), rules)).toBe(false);
  expect(isUnanswered(chat({ bot: true }), { ...rules, bots: true })).toBe(true);
  expect(isUnanswered(chat({}, true), { ...rules, groups: false })).toBe(false);
  expect(isUnanswered(chat(), { ...rules, hours: 24 })).toBe(false);
  expect(isUnanswered(chat(), { ...rules, dismissed: { c: "m" } })).toBe(false);
  expect(isUnanswered(chat({ id: "newer" }), { ...rules, dismissed: { c: "m" } })).toBe(true);
});
