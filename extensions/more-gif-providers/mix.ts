import type { GifItem, GifSource } from "@wailscord/api";

export function interleave<T>(lists: readonly (readonly T[])[]): T[] {
  const longest = Math.max(0, ...lists.map((list) => list.length));
  return Array.from({ length: longest }, (_, index) => lists.flatMap((list) => index < list.length ? [list[index]] : [])).flat();
}

async function gather(sources: readonly GifSource[], load: (source: GifSource) => Promise<GifItem[]>): Promise<GifItem[]> {
  const settled = await Promise.allSettled(sources.map(load));
  const lists = settled.flatMap((result, index) => result.status === "fulfilled"
    ? [result.value.map((gif) => ({ ...gif, id: `${sources[index].name}:${gif.id}` }))] : []);
  if (!lists.length) throw new AggregateError(settled.map((result) => result.status === "rejected" ? result.reason : undefined), "No provider answered.");
  return interleave(lists);
}

export function mixSources(sources: readonly [GifSource, ...GifSource[]]): GifSource {
  const [first] = sources;
  if (sources.length === 1) return first;
  const share = (limit: number) => Math.ceil(limit / sources.length);
  return {
    name: sources.map(({ name }) => name).join(", "),
    search: (query, { limit, format }) => gather(sources, (source) => source.search(query, { limit: share(limit), format })),
    trending: (limit) => gather(sources, (source) => source.trending(share(limit))),
    categories: () => first.categories(),
    suggest: (query) => first.suggest(query),
    select: async (id, query) => {
      const split = id.indexOf(":");
      return sources.find(({ name }) => name === id.slice(0, split))?.select(id.slice(split + 1), query);
    },
  };
}
