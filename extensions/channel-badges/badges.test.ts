import { expect, test } from "vitest";
import type { Channel } from "@wailscord/api";
import { badgesOf } from "./badges";

const channel = (change: Partial<Channel>) => ({ id: "5", guild_id: "1", type: 0, ...change }) as Channel;
const kinds = (change: Partial<Channel>, settings = {}, rules?: string) => badgesOf(channel(change), rules, settings).map(({ kind }) => kind);

test("special badges come before the type", () => {
  const hidden = [{ id: "1", type: 0 as const, allow: "0", deny: "1024" }];
  expect(kinds({ nsfw: true, permission_overwrites: hidden }, {}, "5")).toEqual(["locked", "nsfw", "rules", "text"]);
  expect(kinds({ nsfw: true }, { single: true })).toEqual(["nsfw"]);
});

test("a role that can't see the channel doesn't make it locked", () => {
  expect(kinds({ permission_overwrites: [{ id: "2", type: 0, allow: "0", deny: "1024" }] })).toEqual(["text"]);
});

test("switched off and unknown types show nothing", () => {
  expect(kinds({}, { text: false })).toEqual([]);
  expect(kinds({ type: 99 as Channel["type"] })).toEqual([]);
});
