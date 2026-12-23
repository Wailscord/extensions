import type { ExtensionContext, ToolCall } from "@wailscord/api";
import { expect, test, vi } from "vitest";
import type { Favorite } from "./favorites";
import { registerTools } from "./tools";

const favorite = (name: string, source?: Favorite["source"]): Favorite => ({ url: `https://x/${name}`, name, kind: "file", addedAt: 0, source });
const secret = ["20", "1", "3"], open = ["10", "1", "2"];

function setup() {
  let list = [favorite("open.pdf", ["10", "1", "2"]), favorite("secret.pdf", ["20", "1", "3"]), favorite("linked.pdf")];
  const handlers = new Map<string, (call: ToolCall) => unknown>();
  const sendMessage = vi.fn(async () => ({ id: "99" }));
  const ctx = { data: {}, discord: { sendMessage }, tools: { handle: (name: string, fn: (call: ToolCall) => unknown) => { handlers.set(name, fn); } } } as unknown as ExtensionContext;
  registerTools(ctx, { get: () => list, use: () => list, set: async (next) => { list = next; } }, { get: async (url) => `${url}?fresh` });
  const call = async (name: string, targets: ToolCall["targets"], args = {}) => handlers.get(name)?.({ name, arguments: args, targets });
  return { call, sendMessage, names: () => list.map(({ name }) => name) };
}

test("list returns only files from the checked channel", async () => {
  const { call } = setup();
  expect(await call("list", [{ kind: "channel", ids: ["10"] }])).toMatchObject([{ attachment: open, name: "open.pdf" }]);
  expect(JSON.stringify(await call("list", [{ kind: "channel", ids: ["10"] }]))).not.toContain("https://");
  await expect(call("list", [{ kind: "channel", ids: ["20"], historyDenied: true }])).rejects.toThrow("can't read");
});

test("send and remove go by the checked file, not by other arguments", async () => {
  const { call, sendMessage, names } = setup();
  await call("send", [{ kind: "attachment", ids: open }, { kind: "channel", ids: ["30"] }], { url: "https://x/secret.pdf" });
  expect(sendMessage).toHaveBeenCalledExactlyOnceWith("30", { content: "https://x/open.pdf?fresh" });
  await expect(call("send", [{ kind: "attachment", ids: ["10", "1", "3"] }, { kind: "channel", ids: ["30"] }])).rejects.toThrow("not a favorite");
  await call("remove", [{ kind: "attachment", ids: secret }]);
  expect(names()).toEqual(["open.pdf", "linked.pdf"]);
});
