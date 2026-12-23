import type { Emoji, Sticker } from "@wailscord/api";

export interface Asset {
  id: string;
  name: string;
  kind: "emoji" | "sticker";
  url: string;
  path: string;
}

const STICKER_FILES: Record<number, { extension: string; address: string }> = {
  1: { extension: "png", address: "https://media.discordapp.net/stickers/{id}.png?size=4096&quality=lossless" },
  2: { extension: "png", address: "https://media.discordapp.net/stickers/{id}.png?size=4096" },
  3: { extension: "json", address: "https://discord.com/stickers/{id}.json" },
  4: { extension: "gif", address: "https://media.discordapp.net/stickers/{id}.gif?size=4096" },
};

export const safeName = (name: string) => name.replaceAll(/[<>:"/\\|?*\p{Cc}]/gu, "_").replaceAll(/^[. ]+|[. ]+$/g, "") || "unnamed";

export function listAssets(emojis: readonly Emoji[], stickers: readonly Sticker[]): Asset[] {
  const taken = new Set<string>();
  const place = (folder: string, name: string, id: string, extension: string) => {
    const plain = `${folder}/${safeName(name)}.${extension}`;
    const path = taken.has(plain.toLowerCase()) ? `${folder}/${safeName(name)}_${id}.${extension}` : plain;
    taken.add(path.toLowerCase());
    return path;
  };
  return [
    ...emojis.flatMap(({ id, name, animated }): Asset[] => {
      if (!id || !name) return [];
      const extension = animated ? "gif" : "png";
      return [{ id, name, kind: "emoji", url: `https://cdn.discordapp.com/emojis/${id}.${extension}?quality=lossless`, path: place("emoji", name, id, extension) }];
    }),
    ...stickers.flatMap(({ id, name, format_type }): Asset[] => {
      const file = STICKER_FILES[format_type];
      return file ? [{ id, name, kind: "sticker", url: file.address.replace("{id}", id), path: place("stickers", name, id, file.extension) }] : [];
    }),
  ];
}
