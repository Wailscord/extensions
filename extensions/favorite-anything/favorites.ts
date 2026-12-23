import type { Attachment, Embed } from "@wailscord/api";

export const KINDS = ["image", "video", "audio", "file"] as const;
export type Kind = (typeof KINDS)[number];

export type Source = readonly [channelId: string, messageId: string, attachmentId: string];

export interface Favorite {
  url: string;
  name: string;
  kind: Kind;
  addedAt: number;
  preview?: string;
  width?: number;
  height?: number;
  size?: number;
  source?: Source;
}

const HOST = /^(?:cdn\.discordapp\.com|media\.discordapp\.net)$/;
const SIGNATURE = ["ex", "is", "hm"];
const ANIMATED = 1 << 5;
const PREVIEW = 320;
const EXTENSIONS: Record<Exclude<Kind, "file">, RegExp> = {
  image: /\.(?:png|jpe?g|jfif|webp|avif|gif)$/i,
  video: /\.(?:mp4|webm|mov|m4v)$/i,
  audio: /\.(?:mp3|ogg|oga|opus|wav|flac|m4a|aac)$/i,
};

function discordFile(url: string): URL | undefined {
  const parsed = URL.parse(url);
  return parsed && HOST.test(parsed.hostname) && /^\/(?:ephemeral-)?attachments\//.test(parsed.pathname) ? parsed : undefined;
}

export function withoutSignature(url: string): string {
  const parsed = discordFile(url);
  if (!parsed) return url;
  for (const key of SIGNATURE) parsed.searchParams.delete(key);
  return parsed.href;
}

function kindOf(filename: string, type = ""): Kind {
  const named = type.split("/")[0];
  if (named === "image" || named === "video" || named === "audio") return named;
  return (["image", "video", "audio"] as const).find((kind) => EXTENSIONS[kind].test(filename)) ?? "file";
}

export function isGif({ filename, flags = 0 }: Pick<Attachment, "filename" | "flags">): boolean {
  return (flags & ANIMATED) !== 0 || /\.gif$/i.test(filename);
}

export function fromAttachment({ id, url, filename, title, content_type, size, width, height }: Attachment, [channelId, messageId]: readonly string[], addedAt: number): Favorite {
  return { url: withoutSignature(url), name: title ?? filename, kind: kindOf(filename, content_type), addedAt, size, width: width ?? undefined, height: height ?? undefined, source: [channelId, messageId, id] };
}

export function fromEmbeds(embeds: readonly Embed[], addedAt: number): Favorite[] {
  return embeds.flatMap(({ type, url, title, thumbnail, image, video }) => {
    if (type !== "image" && type !== "video" || !url) return [];
    const media = image ?? thumbnail ?? video;
    const clean = withoutSignature(url);
    const name = title ?? decodeURIComponent(URL.parse(clean)?.pathname.split("/").at(-1) || clean);
    return [{ url: clean, name, kind: type, addedAt, width: media?.width, height: media?.height, preview: discordFile(url) ? undefined : (image ?? thumbnail)?.proxy_url }];
  });
}

export const hasFavorite = (list: readonly Favorite[], url: string) => list.some((item) => item.url === url);

export const favoritesFrom = (list: readonly Favorite[], channelId: string) => list.filter(({ source }) => source?.[0] === channelId);

export const findBySource = (list: readonly Favorite[], ids: readonly string[]) =>
  list.find(({ source }) => source?.length === ids.length && source.every((id, index) => id === ids[index]));

export function keepFavorite(list: readonly Favorite[], item: Favorite): Favorite[] {
  const known = list.findIndex(({ url }) => url === item.url);
  return known < 0 ? [item, ...list] : list.with(known, { ...list[known], source: item.source });
}

export function toggleFavorites(list: readonly Favorite[], items: readonly Favorite[]): Favorite[] {
  const urls = new Set(items.map(({ url }) => url));
  const rest = list.filter(({ url }) => !urls.has(url));
  return rest.length + urls.size === list.length ? rest : [...items, ...rest];
}

export function findFavorites(list: readonly Favorite[], query: string, kind?: Kind): readonly Favorite[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length && !kind) return list;
  return list.filter((item) => (!kind || item.kind === kind) && words.every((word) => item.name.toLowerCase().includes(word)));
}

export function previewUrl({ kind, preview, width, height }: Favorite, fresh: string): string | undefined {
  if (preview) return preview;
  const url = discordFile(fresh);
  if (!url || kind !== "image" && kind !== "video") return;
  url.hostname = "media.discordapp.net";
  url.searchParams.set("format", "webp");
  if (width && height) {
    const scale = Math.min(1, PREVIEW / Math.min(width, height));
    url.searchParams.set("width", String(Math.round(width * scale)));
    url.searchParams.set("height", String(Math.round(height * scale)));
  }
  return url.href;
}
