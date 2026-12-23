import type { PickableEmoji } from "@wailscord/api";
import { expect, test } from "vitest";
import { arrangeEmojis, emojiName, readAlias, replaceAliases, withAlias } from "./aliases";

const unicode = (name: string, surrogates: string): PickableEmoji => ({ type: "unicode", index: 0, names: [name], surrogates });
const smile = unicode("smile", "\u{1F604}"), smirk = unicode("smirk", "\u{1F60F}"), rocket = unicode("rocket", "\u{1F680}");
const party: PickableEmoji = { type: "custom", id: "100000000000000001", name: "party", animated: true, guildId: "1", available: true };
const known = new Map([["smile", smile], ["rocket", rocket], [party.id, party]]);
const resolve = (key: string) => known.get(key);
const order = (query: string, favorites: PickableEmoji[], aliases: Record<string, string>) =>
  arrangeEmojis([smile, smirk], query, favorites, aliases, resolve).map(emojiName);

test("an exact alias comes before favorites, and those before other aliases", () => {
  expect(order("sm", [smirk], { sm: "rocket", smash: party.id })).toEqual(["rocket", "smirk", "party", "smile"]);
});

test("an emoji shows only once", () => {
  expect(order("smile", [smile], { smile: "smile", smiles: "smile" })).toEqual(["smile", "smirk"]);
});

test("a favorite that doesn't match the text stays out", () => {
  expect(order("smi", [rocket], {})).toEqual(["smile", "smirk"]);
});

test("aliases turn into emoji when the message is sent", () => {
  const aliases = { go: "rocket", wow: party.id, lost: "gone" };
  expect(replaceAliases(":go: :WOW: :lost: :other:", aliases, resolve)).toBe("\u{1F680} <a:party:100000000000000001> :lost: :other:");
  expect(replaceAliases("`:go:` <:go:100000000000000002> <a:wow:3>", aliases, resolve)).toBe("`:go:` <:go:100000000000000002> <a:wow:3>");
  expect(replaceAliases(":constructor:", aliases, resolve)).toBe(":constructor:");
});

test("reads an alias with or without colons", () => {
  expect(readAlias(" :Go_1: ")).toBe("go_1");
  expect(readAlias("a")).toBeUndefined();
  expect(readAlias("two words")).toBeUndefined();
});

test("sets and removes an alias", () => {
  const aliases = withAlias({ go: "rocket" }, "wow", party.id);
  expect(aliases).toEqual({ go: "rocket", wow: party.id });
  expect(withAlias(aliases, "go")).toEqual({ wow: party.id });
});
