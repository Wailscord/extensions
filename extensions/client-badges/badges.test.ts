import { expect, test } from "vitest";
import { hiddenMods, parseBadges } from "./badges";

test("only complete badges with a secure address are kept", () => {
  const badges = parseBadges({ users: { 1: [{ tooltip: "A", mod: "vencord", badge: "https://a.example/a.png" }, { tooltip: "B", mod: "x", badge: "http://a.example" }], 2: [{ mod: "y" }] } });
  expect([...badges.keys()]).toEqual(["1"]);
  expect(badges.get("1")).toHaveLength(1);
});

test("hidden mods can be written in any style", () => {
  expect([...hiddenMods("Better Discord, vencord,")]).toEqual(["betterdiscord", "vencord"]);
});
