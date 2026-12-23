import type { GifItem, GifSource } from "@wailscord/api";
import { getJSON, type Fetch } from "./provider";

const KEY = "3Z0688EVWYKH";
const PAGE = 50;

interface Media {
  url: string;
  dims: [number, number];
}

export interface TenorResult {
  id: string;
  itemurl: string;
  media: Record<string, Media | undefined>[];
}

export function tenorGif({ id, itemurl, media: [media = {}] }: TenorResult, format: "webm" | "webp"): GifItem[] {
  const preview = media[format === "webm" ? "tinywebm" : "webp"] ?? media.tinygif;
  if (!preview || !media.gif) return [];
  const [width, height] = preview.dims;
  return [{ id, url: itemurl, src: preview.url, gif_src: media.gif.url, width, height }];
}

export function tenor(fetch: Fetch, locale: string): GifSource {
  const get = <T>(path: string, params: Record<string, string>) => getJSON<T>(fetch, "Tenor", `https://api.tenor.com/v1/${path}`,
    { key: KEY, locale: locale.replace("-", "_"), contentfilter: "medium", ...params });
  const list = async (path: string, limit: number, format: "webm" | "webp", params: Record<string, string> = {}) => {
    const { results } = await get<{ results: TenorResult[] }>(path, { ...params, limit: String(Math.min(limit, PAGE)) });
    return results.flatMap((item) => tenorGif(item, format));
  };
  return {
    name: "Tenor",
    search: (q, { limit, format }) => list("search", limit, format, { q }),
    trending: (limit) => list("trending", limit, "webm"),
    categories: async () => {
      const { tags } = await get<{ tags: { searchterm: string; image: string }[] }>("categories", { type: "featured" });
      return { categories: tags.map(({ searchterm, image }) => ({ name: searchterm, src: image })), preview: tags[0]?.image };
    },
    suggest: async (q) => (await get<{ results: string[] }>("search_suggestions", { q, limit: "5" })).results,
    select: (id, q) => get("registershare", { id, q }),
  };
}
