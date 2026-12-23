import { expect, test } from "vitest";
import type { Embed } from "@wailscord/api";
import { better, hashPrefix, rebrand, videoId } from "./branding";

const vote = { original: false, votes: 1, locked: false };

test("only accepted suggestions of the community replace something", () => {
  expect(better({ titles: [{ ...vote, title: "How >iPhones work >now" }], thumbnails: [{ ...vote, timestamp: 0 }] })).toEqual({ title: "How iPhones work now", time: 0 });
  expect(better({ titles: [{ ...vote, votes: -1, title: "Spam" }], thumbnails: [{ ...vote, votes: -1, timestamp: 5 }] })).toEqual({});
  expect(better({ titles: [{ ...vote, votes: -1, locked: true, title: "Fixed" }], thumbnails: [] })).toEqual({ title: "Fixed" });
  expect(better({ titles: [{ ...vote, original: true, title: "SHOCKING" }, { ...vote, title: "Calm" }], thumbnails: [{ ...vote, original: true, timestamp: null }] })).toEqual({});
});

test("only embeds from YouTube have a video", () => {
  const embed = (url: string, name = "YouTube") => ({ provider: { name }, video: { url } }) as Embed;
  expect(videoId(embed("https://www.youtube.com/embed/jfKfPfyJRdk?start=3"))).toBe("jfKfPfyJRdk");
  expect(videoId(embed("https://www.youtube.com/embed/jfKfPfyJRdk", "Vimeo"))).toBeUndefined();
  expect(videoId(embed("https://evil.test/https://www.youtube.com/embed/jfKfPfyJRdk"))).toBeUndefined();
});

test("a replacement keeps the size of the thumbnail and the original embed", () => {
  const embed = { title: "SHOCKING", thumbnail: { url: "a", proxy_url: "b", width: 480, height: 360 } };
  expect(rebrand(embed, "Calm", "blob:1")).toEqual({ title: "Calm", thumbnail: { url: "blob:1", proxy_url: "blob:1", width: 480, height: 360 } });
  expect(rebrand(embed, undefined, undefined)).toEqual(embed);
  expect(embed.title).toBe("SHOCKING");
});

test("the server learns only the start of the video's hash", async () => {
  expect(await hashPrefix("dQw4w9WgXcQ")).toBe("5f6b");
});
