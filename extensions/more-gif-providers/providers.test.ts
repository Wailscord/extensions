import type { GifItem, GifSource } from "@wailscord/api";
import { expect, test, vi } from "vitest";
import { giphyGif, giphyLanguage } from "./giphy";
import { interleave, mixSources } from "./mix";
import { tenor, tenorGif } from "./tenor";

const gif = (id: string): GifItem => ({ id, url: `https://x/${id}`, src: "", gif_src: "", width: 1, height: 1 });
const source = (name: string, ids: string[]): GifSource => ({
  name, search: vi.fn(async () => ids.map(gif)), trending: async () => ids.map(gif), categories: async () => ({ categories: [], preview: name }),
  suggest: async () => [name], select: vi.fn(async () => undefined),
});

test("mixes the results of all providers in turns", () => {
  expect(interleave([["a", "b", "c"], [], ["1"]])).toEqual(["a", "1", "b", "c"]);
  expect(interleave([])).toEqual([]);
});

test("splits the limit and reports a selection to the right provider", async () => {
  const a = source("A", ["1", "2"]), b = source("B", ["1"]);
  const mixed = mixSources([a, b]);
  expect((await mixed.search("cat", { limit: 25, format: "webm" })).map(({ id }) => id)).toEqual(["A:1", "B:1", "A:2"]);
  expect(a.search).toHaveBeenCalledWith("cat", { limit: 13, format: "webm" });
  await mixed.select("B:7:x", "cat");
  expect(b.select).toHaveBeenCalledWith("7:x", "cat");
  expect(a.select).not.toHaveBeenCalled();
});

test("one broken provider doesn't hide the others, but all broken ones are an error", async () => {
  const broken: GifSource = { ...source("C", []), search: async () => { throw new Error("down"); } };
  const options = { limit: 10, format: "webm" } as const;
  expect(await mixSources([source("A", ["1"]), broken]).search("x", options)).toHaveLength(1);
  await expect(mixSources([broken, broken]).search("x", options)).rejects.toThrow("No provider answered.");
});

test("reads GIFs of Tenor and GIPHY", () => {
  const media = { gif: { url: "https://media.tenor.com/a.gif", dims: [9, 9] as [number, number] }, tinywebm: { url: "https://media.tenor.com/a.webm", dims: [4, 3] as [number, number] } };
  expect(tenorGif({ id: "1", itemurl: "https://tenor.com/view/1", media: [media] }, "webm"))
    .toEqual([{ id: "1", url: "https://tenor.com/view/1", src: "https://media.tenor.com/a.webm", gif_src: "https://media.tenor.com/a.gif", width: 4, height: 3 }]);
  expect(tenorGif({ id: "1", itemurl: "x", media: [] }, "webm")).toEqual([]);
  const images = { original: { url: "https://media3.giphy.com/o.gif", width: "9", height: "9" }, fixed_height: { mp4: "https://media1.giphy.com/s.mp4?cid=1", width: "356", height: "200" } };
  expect(giphyGif({ id: "g", url: "https://giphy.com/gifs/g", images }, "webm")).toEqual([
    { id: "g", url: "https://giphy.com/gifs/g", src: "https://media.giphy.com/s.mp4?cid=1", gif_src: "https://media.giphy.com/o.gif", width: 356, height: 200 }]);
  expect([giphyLanguage("en-US"), giphyLanguage("zh-TW"), giphyLanguage("zh-CN")]).toEqual(["en", "zh-TW", "zh-CN"]);
});

test("Tenor gets the language and at most 50 results", async () => {
  const fetch = vi.fn(async (_url: string) => Response.json({ results: [] }));
  await tenor(fetch, "en-US").search("a b", { limit: 80, format: "webm" });
  const url = new URL(fetch.mock.calls[0][0]);
  expect(Object.fromEntries(url.searchParams)).toMatchObject({ locale: "en_US", q: "a b", limit: "50" });
});
