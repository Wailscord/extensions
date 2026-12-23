import type { Channel, ExtensionContext, Guild } from "@wailscord/api";
import { expect, test } from "vitest";
import { inviteChannel, inviteExists, pickReusable, toInvite } from "./invites";

const now = Date.parse("2026-01-01T00:00:00Z");

test("reuses the invite that stays valid longest", () => {
  const invites = [
    { code: "soon", expires_at: "2026-01-01T00:05:00Z" }, { code: "week", expires_at: "2026-01-08T00:00:00Z" },
    { code: "day", created_at: "2026-01-01T00:00:00Z", max_age: 86_400 }, { code: "limited", max_age: 0, max_uses: 5 }, { code: "guest", max_age: 0, temporary: true },
  ];
  expect(pickReusable(invites, now)?.code).toBe("week");
  expect(pickReusable([...invites, { code: "forever", max_age: 0 }], now)).toEqual({ code: "forever", expiresAt: null });
  expect(pickReusable([invites[0], invites[3], invites[4]], now)).toBeUndefined();
});

test("a revoked invite is gone, but another error says nothing about it", async () => {
  const answer = (request: () => Promise<unknown>) => inviteExists({ discord: { request } as unknown as ExtensionContext["discord"] }, "abc");
  const refuse = (status: number) => () => Promise.reject(Object.assign(new Error("refused"), { status }));
  await expect(answer(async () => ({ code: "abc" }))).resolves.toBe(true);
  await expect(answer(refuse(404))).resolves.toBe(false);
  await expect(answer(refuse(500))).rejects.toThrow("refused");
});

test("a new invite without dates counts from now", () => {
  expect(toInvite({ code: "new", max_age: 1800 }, now).expiresAt).toBe(now + 1_800_000);
});

test("prefers the open channel, then the welcome channel, then the first one", () => {
  const guild = { id: "1", system_channel_id: "12" } as unknown as Guild;
  const channels = [{ id: "13", type: 0, position: 2 }, { id: "11", type: 0, position: 1 }, { id: "12", type: 0, position: 3 }, { id: "10", type: 4, position: 0 }] as unknown as Channel[];
  expect(inviteChannel(guild, channels, "13", () => true)?.id).toBe("13");
  expect(inviteChannel(guild, channels, "99", () => true)?.id).toBe("12");
  expect(inviteChannel(guild, channels, "99", (id) => id !== "12")?.id).toBe("11");
  expect(inviteChannel(guild, channels, "10", (id) => id === "10")).toBeUndefined();
});
