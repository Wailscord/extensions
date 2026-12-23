import type { Embed, ExtensionContext } from "@wailscord/api";
import { better, hashPrefix, rebrand, videoId, type Branding, type Replace } from "./branding";

const MAX_VIDEOS = 200;
const PARALLEL = 2;

interface Video {
  title?: string;
  picture?: string;
}

type Context = Pick<ExtensionContext, "fetch" | "hooks" | "settings">;

async function load({ fetch, settings }: Context, id: string): Promise<Video | undefined> {
  const answer = await fetch(`https://sponsor.ajay.app/api/branding/${await hashPrefix(id)}`);
  if (!answer.ok) return;
  const branding = (await answer.json() as Record<string, Branding | undefined>)[id];
  if (!branding) return;
  const { title, time } = better(branding);
  if (time === undefined || settings.get().replace === "titles") return title ? { title } : undefined;
  const picture = await fetch(`https://dearrow-thumb.ajay.app/api/v1/getThumbnail?videoID=${id}&time=${time}`);
  const image = picture.status === 200 && picture.headers.get("content-type")?.startsWith("image/");
  if (!image) return title ? { title } : undefined;
  return { title, picture: URL.createObjectURL(await picture.blob()) };
}

function release(video: Video | undefined) {
  if (video?.picture) URL.revokeObjectURL(video.picture);
}

function createLoader(ctx: Context, done: (id: string, video: Video) => void) {
  const waiting: string[] = [];
  let running = 0, stopped = false;

  async function run() {
    if (running >= PARALLEL) return;
    running++;
    for (let id = waiting.pop(); id && !stopped; id = waiting.pop()) {
      const video = await load(ctx, id).catch((error: unknown) => { console.error(error); return undefined; });
      if (stopped) release(video);
      else if (video) done(id, video);
    }
    running--;
  }

  return {
    add(id: string) {
      waiting.push(id);
      queueMicrotask(() => void run());
    },
    stop: () => { stopped = true; },
  };
}

export function createLibrary(ctx: Context) {
  const { hooks, settings } = ctx;
  const videos = new Map<string, Video | undefined>();
  const chosen = new Map<string, boolean>();
  const listeners = new Set<() => void>();
  let changed = new WeakMap<Embed, Embed>();
  let replaced = settings.get().replace;
  const loader = createLoader(ctx, (id, video) => {
    videos.set(id, video);
    refresh();
  });

  function refresh() {
    changed = new WeakMap();
    for (const fn of listeners) fn();
    hooks.refresh();
  }

  function find(id: string): Video | undefined {
    const known = videos.get(id), asked = videos.delete(id);
    videos.set(id, known);
    if (asked) return known;
    for (const [oldest, video] of videos) {
      if (videos.size <= MAX_VIDEOS) break;
      videos.delete(oldest);
      release(video);
    }
    loader.add(id);
  }

  function wanted(id: string): Video {
    const { title, picture } = find(id) ?? {};
    const replace = settings.get().replace as Replace;
    return { title: replace === "thumbnails" ? undefined : title, picture: replace === "titles" ? undefined : picture };
  }

  const isReplaced = (id: string) => chosen.get(id) ?? settings.get().automatic !== false;

  return {
    replace(embed: Embed): Embed {
      const id = videoId(embed);
      if (!id) return embed;
      const { title, picture } = wanted(id);
      if (!title && !picture || !isReplaced(id)) return embed;
      const known = changed.get(embed);
      if (known) return known;
      const next = rebrand(embed, title, picture);
      changed.set(embed, next);
      return next;
    },
    state(id: string): "none" | "original" | "replaced" {
      const { title, picture } = wanted(id);
      return !title && !picture ? "none" : isReplaced(id) ? "replaced" : "original";
    },
    toggle(id: string) {
      chosen.set(id, !isReplaced(id));
      refresh();
    },
    settingsChanged() {
      if (settings.get().replace !== replaced) {
        replaced = settings.get().replace;
        for (const video of videos.values()) release(video);
        videos.clear();
      }
      refresh();
    },
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
    stop() {
      loader.stop();
      for (const video of videos.values()) release(video);
    },
  };
}
