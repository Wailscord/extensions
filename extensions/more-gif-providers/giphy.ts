import type { GifItem, GifSource } from "@wailscord/api";
import { getJSON, type Fetch } from "./provider";

const KEY = "Gc7131jiJuvI7IdN0HZ1D7nh0ow5BU6g";
const PAGE = 50;

interface Picture {
  url?: string;
  mp4?: string;
  webp?: string;
  width: string;
  height: string;
}

export interface GiphyResult {
  id: string;
  url: string;
  images: Record<string, Picture | undefined>;
}

export const mainHost = (url: string) => url.replace(/^https:\/\/media\d+\.giphy\.com\//, "https://media.giphy.com/");

export function giphyGif({ id, url, images: { original, fixed_height: preview } }: GiphyResult, format: "webm" | "webp"): GifItem[] {
  const src = (format === "webm" ? preview?.mp4 : preview?.webp) ?? preview?.url;
  if (!preview || !src || !original?.url) return [];
  return [{ id, url, src: mainHost(src), gif_src: mainHost(original.url), width: Number(preview.width), height: Number(preview.height) }];
}

export function giphyLanguage(locale: string): string {
  if (locale.startsWith("zh")) return /TW|Hant/i.test(locale) ? "zh-TW" : "zh-CN";
  return locale.split("-")[0];
}

export function giphy(fetch: Fetch, locale: string): GifSource {
  const get = async <T>(path: string, params: Record<string, string> = {}) => (await getJSON<{ data: T }>(fetch, "GIPHY", `https://api.giphy.com/v1/gifs/${path}`,
    { api_key: KEY, lang: giphyLanguage(locale), rating: "pg-13", ...params })).data;
  const list = async (path: string, limit: number, format: "webm" | "webp", params: Record<string, string> = {}) =>
    (await get<GiphyResult[]>(path, { ...params, limit: String(Math.min(limit, PAGE)) })).flatMap((item) => giphyGif(item, format));
  return {
    name: "GIPHY",
    search: (q, { limit, format }) => list("search", limit, format, { q }),
    trending: (limit) => list("trending", limit, "webm"),
    categories: async () => {
      const found = await get<{ name: string; gif?: GiphyResult }[]>("categories");
      const categories = found.flatMap(({ name, gif }) => gif ? giphyGif(gif, "webm").map(({ src }) => ({ name, src })) : []);
      return { categories, preview: categories[0]?.src };
    },
    suggest: async (q) => (await get<{ name: string }[]>("search/tags", { q, limit: "5" })).map(({ name }) => name),
    select: async () => undefined,
  };
}
