import type { Channel, ExtensionContext } from "@wailscord/api";

const CATEGORY = 4;
const PAUSE = 500;
const COPIED = ["type", "topic", "nsfw", "bitrate", "user_limit", "rate_limit_per_user", "rtc_region", "video_quality_mode", "default_auto_archive_duration", "default_thread_rate_limit_per_user", "default_reaction_emoji", "default_sort_order", "default_forum_layout"] as const;

export interface Choice {
  name: string;
  permissions: boolean;
  channels: boolean;
}

export function requestFor(channel: Channel, name: string, permissions: boolean, parent?: string) {
  const settings = channel.type === CATEGORY ? [["type", CATEGORY]] : COPIED.filter((key) => channel[key] != null).map((key) => [key, channel[key]]);
  const tags = channel.available_tags as { name: string; moderated?: boolean; emoji_id?: string | null; emoji_name?: string | null }[] | undefined;
  return {
    ...Object.fromEntries(settings),
    name,
    ...(parent && { parent_id: parent }),
    ...(tags?.length && { available_tags: tags.map(({ name: tag, moderated, emoji_id, emoji_name }) => ({ name: tag, moderated, emoji_id, emoji_name })) }),
    permission_overwrites: permissions ? (channel.permission_overwrites ?? []).map(({ id, type, allow, deny }) => ({ id, type, allow, deny })) : [],
  };
}

export function childrenOf(data: ExtensionContext["data"], category: Channel): Channel[] {
  return data.getGuildChannels(category.guild_id ?? "").filter(({ parent_id }) => parent_id === category.id).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
}

export async function duplicate({ data, discord }: Pick<ExtensionContext, "data" | "discord">, category: Channel, { name, permissions, channels }: Choice, progress: (done: number, total: number) => void = () => {}) {
  if (category.type !== CATEGORY || !category.guild_id) throw new Error("This channel is not a category");
  const path = `/guilds/${category.guild_id}/channels`;
  const children = channels ? childrenOf(data, category) : [];
  const created = await discord.request<Channel>("POST", path, { body: requestFor(category, name, permissions) });
  const copies: Channel[] = [];
  for (const child of children) {
    progress(copies.length, children.length);
    await new Promise((resolve) => { setTimeout(resolve, PAUSE); });
    copies.push(await discord.request<Channel>("POST", path, { body: requestFor(child, child.name ?? "channel", permissions, created.id) }));
  }
  return { id: created.id, name: created.name, channels: copies.map((copy) => ({ id: copy.id, name: copy.name })) };
}
