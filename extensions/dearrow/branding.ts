import type { Embed } from "@wailscord/api";

interface Submission {
  original: boolean;
  votes: number;
  locked: boolean;
}

export interface Branding {
  titles: (Submission & { title: string })[];
  thumbnails: (Submission & { timestamp: number | null })[];
}

export interface Better {
  title?: string;
  time?: number;
}

export type Replace = "all" | "titles" | "thumbnails";

export function videoId({ provider, video }: Embed): string | undefined {
  if (provider?.name !== "YouTube" || !video) return;
  return /^https:\/\/www\.youtube(?:-nocookie)?\.com\/embed\/([\w-]{11})(?:[?/]|$)/.exec(video.url)?.[1];
}

const accepted = <T extends Submission>([first]: T[]) => first && !first.original && (first.locked || first.votes >= 0) ? first : undefined;

export function better({ titles, thumbnails }: Branding): Better {
  const title = accepted(titles)?.title.replaceAll(/(^|\s)>(\S)/g, "$1$2").trim();
  return { title: title || undefined, time: accepted(thumbnails)?.timestamp ?? undefined };
}

export function rebrand(embed: Embed, title: string | undefined, picture: string | undefined): Embed {
  return {
    ...embed,
    ...title && { title },
    ...picture && embed.thumbnail && { thumbnail: { ...embed.thumbnail, url: picture, proxy_url: picture } },
  };
}

export async function hashPrefix(id: string): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(id)));
  return [...hash.subarray(0, 2)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
