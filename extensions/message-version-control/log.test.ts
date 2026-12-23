import { expect, test } from "vitest";
import type { Message } from "@wailscord/api";
import { Log } from "./log";

const message = (id: string, change: Partial<Message> = {}) => ({ id, channel_id: "c", content: `m${id}`, timestamp: "t0", edited_timestamp: null, author: { id: "1" }, reactions: [{}], ...change }) as Message;
const whole = { hasMoreBefore: false, hasMoreAfter: false };

test("a deleted message goes back to its place, without reactions", () => {
  const log = new Log(10);
  log.remove(message("5"), 1);
  const shown = log.insertInto([message("2"), message("10")], "c", whole);
  expect(shown.map(({ id }) => id)).toEqual(["2", "5", "10"]);
  expect(shown[1]).toMatchObject({ deleted: true, reactions: [] });
});

test("nothing is added outside of the loaded history, in other channels or twice", () => {
  const log = new Log(10);
  for (const id of ["1", "5", "20"]) log.remove(message(id), 1);
  const shown = [message("2"), message("10")];
  expect(log.insertInto(shown, "c", { hasMoreBefore: true, hasMoreAfter: true }).map(({ id }) => id)).toEqual(["2", "5", "10"]);
  expect(log.insertInto(shown, "other", whole)).toBe(shown);
  expect(log.insertInto([message("1"), message("5"), message("20")], "c", whole)).toHaveLength(3);
});

test("every earlier version stays, also after the deletion", () => {
  const log = new Log(10);
  log.edit(message("5", { content: "one" }), "two", 1);
  expect(log.get("5")?.message.content).toBe("two");
  log.edit(message("5", { content: "two", edited_timestamp: "t1" }), "three", 2);
  log.remove(message("5", { content: "three" }), 3);
  expect(log.get("5")).toMatchObject({ versions: [{ content: "one", at: "t0" }, { content: "two", at: "t1" }], deletedAt: 3, message: { content: "three" } });
});

test("the oldest entries leave when the log is full or they expire", () => {
  const log = new Log(2);
  for (const id of ["1", "2", "3"]) log.remove(message(id), Number(id));
  expect(log.all().map((entry) => entry.message.id)).toEqual(["3", "2"]);
  log.dropBefore(3);
  expect(log.all()).toHaveLength(1);
});
