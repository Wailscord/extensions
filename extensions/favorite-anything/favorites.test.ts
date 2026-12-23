import type { Attachment } from "@wailscord/api";
import { expect, test } from "vitest";
import { favoritesFrom, findBySource, findFavorites, fromAttachment, fromEmbeds, isGif, keepFavorite, previewUrl, toggleFavorites, withoutSignature } from "./favorites";

const from = ["10", "1"];
const link = "https://cdn.discordapp.com/attachments/1/2/cat.png";
const file = (filename: string, more: Partial<Attachment> = {}): Attachment =>
  ({ id: "2", filename, size: 10, url: `https://cdn.discordapp.com/attachments/1/2/${filename}?ex=1&is=2&hm=3`, proxy_url: "", ...more });

test("a favorite keeps no signature, because it expires", () => {
  expect(withoutSignature(`${link}?ex=1&is=2&hm=3`)).toBe(link);
  expect(withoutSignature("https://example.com/a.png?ex=1")).toBe("https://example.com/a.png?ex=1");
  expect(fromAttachment(file("cat.png"), from, 5)).toMatchObject({ url: link, name: "cat.png", kind: "image", addedAt: 5 });
});

test("the kind comes from the type, then from the name", () => {
  const kind = (attachment: Attachment) => fromAttachment(attachment, from, 0).kind;
  expect(kind(file("clip", { content_type: "video/mp4" }))).toBe("video");
  expect(kind(file("song.FLAC"))).toBe("audio");
  expect(kind(file("notes.pdf", { content_type: "application/pdf" }))).toBe("file");
  expect(isGif(file("a.gif"))).toBe(true);
  expect(isGif(file("a.webp", { flags: 32 }))).toBe(true);
  expect(isGif(file("a.webp"))).toBe(false);
});

test("pictures and videos behind a link count, other embeds don't", () => {
  const found = fromEmbeds([
    { type: "image", url: "https://example.com/dog%20one.png", thumbnail: { url: "x", proxy_url: "https://images-ext-1.discordapp.net/external/a/dog.png", width: 8, height: 4 } },
    { type: "article", url: "https://example.com" }, { type: "gifv", url: "https://tenor.com/a" },
  ], 1);
  expect(found).toEqual([{ url: "https://example.com/dog%20one.png", name: "dog one.png", kind: "image", addedAt: 1, width: 8, height: 4, preview: "https://images-ext-1.discordapp.net/external/a/dog.png" }]);
});

test("toggles one or several at once, newest first", () => {
  const a = fromAttachment(file("a.png"), from, 1), b = fromAttachment(file("b.png"), from, 2);
  expect(toggleFavorites([a], [b])).toEqual([b, a]);
  expect(toggleFavorites([b, a], [a])).toEqual([b]);
  expect(toggleFavorites([a], [a, b])).toEqual([a, b]);
  expect(toggleFavorites([a, b], [a, b])).toEqual([]);
});

test("finds by words and kind", () => {
  const list = [fromAttachment(file("Summer Beach.png"), from, 1), fromAttachment(file("beach.mp4"), from, 1)];
  expect(findFavorites(list, "beach summer")).toEqual([list[0]]);
  expect(findFavorites(list, "", "video")).toEqual([list[1]]);
});

test("previews are small, and files have none", () => {
  const picture = fromAttachment(file("cat.png", { width: 1600, height: 640 }), from, 0);
  const url = new URL(previewUrl(picture, `${link}?ex=9`) ?? "");
  expect([url.hostname, url.searchParams.get("ex"), url.searchParams.get("width"), url.searchParams.get("height")]).toEqual(["media.discordapp.net", "9", "800", "320"]);
  expect(previewUrl(fromAttachment(file("notes.pdf"), from, 0), link)).toBeUndefined();
});

test("agents find a favorite only by the place it came from", () => {
  const here = fromAttachment(file("a.png"), ["10", "1"], 1), there = fromAttachment(file("b.png"), ["20", "1"], 1);
  const [linked] = fromEmbeds([{ type: "image", url: "https://example.com/c.png" }], 1);
  const list = [here, there, linked];
  expect(favoritesFrom(list, "10")).toEqual([here]);
  expect(findBySource(list, ["20", "1", "2"])).toBe(there);
  expect(findBySource(list, ["10", "1", "3"])).toBeUndefined();
  expect(findBySource(list, [])).toBeUndefined();
});

test("adding a known file keeps it in place and notes where it is", () => {
  const known = fromAttachment(file("a.png"), ["20", "9"], 1), other = fromAttachment(file("b.png"), from, 2);
  expect(keepFavorite([other, known], fromAttachment(file("a.png"), from, 5))).toEqual([other, { ...known, source: ["10", "1", "2"] }]);
  expect(keepFavorite([other], known)).toEqual([known, other]);
});
