import { expect, test } from "vitest";
import type { Channel, Role } from "@wailscord/api";
import { memberPermissions, overwritePermissions, type Entry } from "./resolve";

type Overwrite = NonNullable<Channel["permission_overwrites"]>[number];

const VIEW = String(1n << 10n), SEND = 1n << 11n, ADMIN = String(1n << 3n);
const role = (id: string, name: string, permissions: string) => ({ id, name, permissions }) as Role;
const guild = { id: "1", owner_id: "9" };
const everyone = role("1", "@everyone", VIEW), writer = role("2", "Writer", String(SEND));
const entry = (entries: Entry[], name: string) => entries.find((found) => found.name === name);

test("each permission names the role that gives it", () => {
  const entries = memberPermissions(guild, [writer, everyone], "5");
  expect(entry(entries, "Send Messages")).toEqual({ name: "Send Messages", allowed: true, source: "Writer" });
  expect(entry(entries, "View Channels")?.source).toBe("@everyone");
  expect(entry(entries, "Ban Members")).toMatchObject({ allowed: false, source: "No role" });
});

test("the owner and administrators can do everything, whatever a channel denies", () => {
  const deny: Overwrite[] = [{ id: "1", type: 0, allow: "0", deny: String(SEND) }];
  expect(memberPermissions(guild, [everyone], "9", deny).every(({ allowed }) => allowed)).toBe(true);
  expect(entry(memberPermissions(guild, [role("3", "Admin", ADMIN), everyone], "5", deny), "Send Messages")).toMatchObject({ allowed: true, source: "Admin" });
});

test("channel settings go from everyone to roles to the member", () => {
  const everyoneDenied: Overwrite = { id: "1", type: 0, allow: "0", deny: String(SEND) }, roleAllowed: Overwrite = { id: "2", type: 0, allow: String(SEND), deny: "0" };
  const memberDenied: Overwrite = { id: "5", type: 1, allow: "0", deny: String(SEND) };
  const send = (...overwrites: Overwrite[]) => entry(memberPermissions(guild, [writer, everyone], "5", overwrites), "Send Messages");
  expect(send(everyoneDenied)).toMatchObject({ allowed: false, source: "@everyone in this channel" });
  expect(send(everyoneDenied, roleAllowed)).toMatchObject({ allowed: true, source: "Writer in this channel" });
  expect(send(everyoneDenied, roleAllowed, memberDenied)).toMatchObject({ allowed: false, source: "This member in this channel" });
});

test("an overwrite lists only what it changes", () => {
  expect(overwritePermissions({ id: "2", type: 0, allow: String(SEND), deny: VIEW }, "Writer").map(({ name, allowed }) => [name, allowed]))
    .toEqual([["View Channels", false], ["Send Messages", true]]);
});
