import { expect, test } from "vitest";
import type { Attachment, Message } from "@wailscord/api";
import { canChangeFiles, filesAfter } from "./files";

const file = (id: string) => ({ id, filename: `${id}.png` }) as Attachment;
const message = (over: Partial<Message> = {}) => ({ author: { id: "1" }, type: 0, flags: 0, content: "", attachments: [file("1"), file("2")], ...over }) as Message;

test("only the user's own plain messages can change", () => {
  expect(canChangeFiles(message(), "1")).toBe(true);
  expect(canChangeFiles(message({ type: 19, flags: 4 }), "1")).toBe(true);
  for (const locked of [{ type: 7 }, { flags: 1 << 13 }, { flags: 1 << 15 }, { state: "SENDING" }]) expect(canChangeFiles(message(locked), "1")).toBe(false);
  expect(canChangeFiles(message(), "2")).toBe(false);
});

test("an edit names every file that stays", () => {
  const added = { id: "0", filename: "new.txt", uploaded_filename: "x/new.txt" };
  expect(filesAfter(message(), { add: [added] })).toEqual([{ id: "1" }, { id: "2" }, added]);
  expect(filesAfter(message(), { remove: "1" })).toEqual([{ id: "2" }]);
  expect(filesAfter(message(), { change: { id: "2", description: "a cat" } })).toEqual([{ id: "1" }, { id: "2", description: "a cat" }]);
});

test("an edit that Discord would refuse fails before the request", () => {
  expect(() => filesAfter(message(), { remove: "9" })).toThrow("no such file");
  expect(() => filesAfter(message({ attachments: [file("1")] }), { remove: "1" })).toThrow("at least one file");
  expect(filesAfter(message({ attachments: [file("1")], content: "hi" }), { remove: "1" })).toEqual([]);
  expect(() => filesAfter(message({ attachments: Array.from({ length: 10 }, (_, i) => file(String(i))) }), { add: [{ id: "0", filename: "a", uploaded_filename: "a" }] })).toThrow("up to 10");
});
