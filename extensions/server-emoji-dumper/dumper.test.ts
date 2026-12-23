import type { Emoji, Sticker } from "@wailscord/api";
import { expect, test, vi } from "vitest";
import { listAssets, safeName } from "./assets";
import { downloadAssets, splitEntries } from "./download";

const emoji = (id: string, name: string, animated = false): Emoji => ({ id, name, animated });
const sticker = (id: string, name: string, format_type: number): Sticker => ({ id, name, format_type, description: null, tags: "", type: 2 });

test("every file gets its own name and the format Discord has", () => {
  const assets = listAssets([emoji("1", "cat"), emoji("2", "Cat"), emoji("3", "dance", true)], [sticker("4", "a/b", 3), sticker("5", "cat", 4), sticker("6", "new", 9)]);
  expect(assets.map(({ path }) => path)).toEqual(["emoji/cat.png", "emoji/Cat_2.png", "emoji/dance.gif", "stickers/a_b.json", "stickers/cat.gif"]);
  expect(assets[3].url).toBe("https://discord.com/stickers/4.json");
});

test("names are safe on every system", () => {
  expect(safeName("../../etc")).toBe("_.._etc");
  expect(safeName("what?\n")).toBe("what__");
  expect(safeName("...")).toBe("unnamed");
});

test("loads one after the other and goes on after a failure", async () => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  const assets = listAssets([emoji("1", "a"), emoji("2", "b"), emoji("3", "c")], []);
  const steps: string[] = [];
  const result = await downloadAssets(assets, {
    load: async (url) => { steps.push(url.slice(34, 35)); if (url.includes("/2.")) throw new Error("gone"); return new Uint8Array(2); },
    pause: async () => { steps.push("pause"); }, onProgress: () => undefined, signal: new AbortController().signal,
  });
  expect(steps).toEqual(["1", "pause", "2", "pause", "3"]);
  expect(result.failed).toEqual(["b"]);
  expect(result.entries.map(({ name }) => name)).toEqual(["emoji/a.png", "emoji/c.png"]);
});

test("cancel stops before the next file", async () => {
  const stop = new AbortController();
  const load = vi.fn(async () => { stop.abort(); return new Uint8Array(1); });
  await expect(downloadAssets(listAssets([emoji("1", "a"), emoji("2", "b")], []), { load, pause: async () => undefined, onProgress: () => undefined, signal: stop.signal }))
    .rejects.toMatchObject({ name: "AbortError" });
  expect(load).toHaveBeenCalledOnce();
});

test("big servers are split into parts", () => {
  const entries = [30, 20, 10, 50].map((size, index) => ({ name: String(index), data: new Uint8Array(size) }));
  expect(splitEntries(entries, 40).map((part) => part.map(({ name }) => name))).toEqual([["0"], ["1", "2"], ["3"]]);
});
