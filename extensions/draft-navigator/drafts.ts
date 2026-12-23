import type { DiscordData } from "@wailscord/api";

export interface Draft {
  id: string;
  text: string;
  name: string;
  place: string;
  guildId?: string;
  available: boolean;
}

function describe(data: DiscordData, id: string): Omit<Draft, "id" | "text"> {
  const channel = data.getChannel(id);
  if (!channel) return { name: "Unavailable channel", place: "", available: false };
  const name = data.getChannelName(id) || "Direct message";
  const { guild_id: guildId } = channel;
  const parent = channel.parent_id && data.getChannelName(channel.parent_id);
  const place = guildId ? [parent, data.getGuild(guildId)?.name].filter(Boolean).join(" in ") : channel.type === 3 ? "Group" : "Direct message";
  return { name, place, guildId, available: true };
}

export function listDrafts(data: DiscordData, drafts: ReadonlyMap<string, string>): Draft[] {
  const found: Draft[] = [];
  for (const [id, text] of drafts) if (text.trim() && /^\d+$/.test(id)) found.push({ id, text, ...describe(data, id) });
  return found.reverse();
}

export function findDrafts(drafts: Draft[], query: string): Draft[] {
  const wanted = query.trim().toLowerCase();
  return wanted ? drafts.filter(({ name, place, text }) => [name, place, text].some((value) => value.toLowerCase().includes(wanted))) : drafts;
}
