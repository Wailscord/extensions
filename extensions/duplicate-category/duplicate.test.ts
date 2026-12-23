import { expect, test, vi } from "vitest";
import type { Channel, ExtensionContext } from "@wailscord/api";
import { duplicate, requestFor } from "./duplicate";

const overwrite = { id: "1", type: 0 as const, allow: "0", deny: "1024" };
const category = { id: "10", guild_id: "1", type: 4, name: "Projects", permission_overwrites: [overwrite] } as Channel;
const child = (id: string, position: number) => ({ id, guild_id: "1", type: 0, name: `c${id}`, parent_id: "10", position, topic: "Hi", last_message_id: "99" }) as Channel;

test("a copy has the settings of a channel but not its history", () => {
  expect(requestFor(child("11", 0), "new", true, "20")).toEqual({ type: 0, topic: "Hi", name: "new", parent_id: "20", permission_overwrites: [] });
  expect(requestFor(category, "Copy", true).permission_overwrites).toEqual([overwrite]);
  expect(requestFor(category, "Copy", false).permission_overwrites).toEqual([]);
});

test("channels are created one after the other in the new category", async () => {
  vi.useFakeTimers();
  const request = vi.fn(async (_method: string, _path: string, options: { body: { name: string } }) => ({ id: `n${request.mock.calls.length}`, name: options.body.name }));
  const ctx = { data: { getGuildChannels: () => [category, child("12", 2), child("11", 1)] }, discord: { request } } as unknown as ExtensionContext;
  const result = duplicate(ctx, category, { name: "Copy", permissions: true, channels: true });
  await vi.runAllTimersAsync();
  expect(await result).toEqual({ id: "n1", name: "Copy", channels: [{ id: "n2", name: "c11" }, { id: "n3", name: "c12" }] });
  expect(request.mock.calls[1]?.[2]?.body).toMatchObject({ parent_id: "n1" });
  vi.useRealTimers();
});

test("other channels are refused", async () => {
  await expect(duplicate({} as ExtensionContext, child("11", 0), { name: "x", permissions: true, channels: false })).rejects.toThrow("not a category");
});
