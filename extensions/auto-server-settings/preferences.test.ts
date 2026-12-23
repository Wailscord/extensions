import { expect, test } from "vitest";
import { justJoined, notifications, privacy } from "./preferences";

test("the level is the server's own unless the user chose one", () => {
  expect(notifications({ messages: "default" }).message_notifications).toBe(3);
  expect(notifications({ messages: "mentions", suppress_roles: true })).toMatchObject({ message_notifications: 1, suppress_roles: true, muted: false, mobile_push: true });
});

test("privacy changes only what the user chose", () => {
  expect(privacy({ allow_messages: "deny", allow_requests: "keep", allow_activity: "allow" })).toEqual({ messages: false, activity: true });
});

test("a server that comes back after an outage is not new", () => {
  const now = Date.parse("2026-12-24T12:00:00Z");
  expect(justJoined("2026-12-24T11:59:30Z", now)).toBe(true);
  expect(justJoined("2025-01-01T00:00:00Z", now)).toBe(false);
  expect(justJoined(undefined, now)).toBe(false);
});
