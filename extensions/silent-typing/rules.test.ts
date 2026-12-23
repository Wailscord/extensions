import { expect, test } from "vitest";
import { isHidden, setPlace, standard, togglePlace } from "./rules";

const path = ["thread", "channel", "server"];

test("the closest rule wins", () => {
  const rules = { hide: true, places: { server: false, channel: true } };
  expect(isHidden(rules, path)).toBe(true);
  expect(isHidden(rules, ["other", undefined, "server"])).toBe(false);
  expect(isHidden(rules, ["dm", undefined, undefined])).toBe(true);
});

test("switching a channel twice leaves no rule behind", () => {
  const shown = togglePlace(standard, path);
  expect(isHidden(shown, path)).toBe(false);
  expect(isHidden(shown, ["channel", null, "server"])).toBe(true);
  expect(togglePlace(shown, path)).toEqual(standard);
});

test("a switch works against the rule of the server", () => {
  const rules = setPlace(standard, "server", false);
  const hidden = togglePlace(rules, path);
  expect(hidden.places).toEqual({ server: false, thread: true });
});
