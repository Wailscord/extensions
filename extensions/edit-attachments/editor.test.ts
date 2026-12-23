import { expect, test } from "vitest";
import type { ExtensionContext, Message } from "@wailscord/api";
import { createEditor } from "./editor";

const at = (second: number) => `2026-12-23T20:00:0${second}.000000+00:00`;
const message = (second: number, ...ids: string[]) =>
  ({ id: "2", author: { id: "1" }, type: 0, content: "", edited_timestamp: at(second), attachments: ids.map((id) => ({ id })) }) as Message;

function open(stored: Message) {
  const state = { stored, clock: 1, sent: [] as string[][] };
  const request = async (_method: string, _path: string, { body }: { body: { attachments: { id: string }[] } }) => {
    const ids = body.attachments.map(({ id }) => id);
    state.sent.push(ids);
    return message(state.clock++, ...ids);
  };
  const upload = async (_channel: string, files: { file: File }[]) => files.map(({ file: { name } }) => ({ id: name, filename: name, uploaded_filename: name }));
  const data = { getMessage: () => state.stored, getCurrentUser: () => ({ id: "1" }), getChannel: () => undefined };
  return { state, editor: createEditor({ data, discord: { request, upload } } as unknown as ExtensionContext) };
}

const target = ["1", "2"];
const add = (name: string) => [{ file: new File(["x"], name) }];

test("an edit keeps the files of the one before while the client still has the old message", async () => {
  const { state, editor } = open(message(0, "a"));
  await Promise.all([editor.add(target, add("b")), editor.add(target, add("c"))]);
  await editor.change(target, { remove: "a" });
  expect(state.sent).toEqual([["a", "b"], ["a", "b", "c"], ["b", "c"]]);
});

test("a newer edit from another device wins", async () => {
  const { state, editor } = open(message(0, "a"));
  await editor.add(target, add("b"));
  state.stored = message(5, "z");
  await editor.add(target, add("c"));
  expect(state.sent.at(-1)).toEqual(["z", "c"]);
});
