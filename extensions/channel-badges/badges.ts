import type { Channel } from "@wailscord/api";

const PUBLIC = 1024n;

const TYPES: Record<number, [string, string]> = {
  0: ["text", "Text"], 2: ["voice", "Voice"], 4: ["category", "Category"], 5: ["announcement", "News"], 10: ["thread", "Thread"],
  11: ["thread", "Thread"], 12: ["private", "Private"], 13: ["stage", "Stage"], 15: ["forum", "Forum"], 16: ["media", "Media"],
};

export interface Badge {
  kind: string;
  label: string;
}

function isLocked({ guild_id, permission_overwrites, thread_metadata }: Channel): boolean {
  if ((thread_metadata as { locked?: boolean } | undefined)?.locked) return true;
  return permission_overwrites?.some(({ id, deny }) => id === guild_id && (BigInt(deny) & PUBLIC) !== 0n) ?? false;
}

export function badgesOf(channel: Channel, rulesChannelId: string | null | undefined, settings: Record<string, unknown>): Badge[] {
  const badges: Badge[] = [];
  if (isLocked(channel)) badges.push({ kind: "locked", label: "Locked" });
  if (channel.nsfw) badges.push({ kind: "nsfw", label: "18+" });
  if (rulesChannelId === channel.id) badges.push({ kind: "rules", label: "Rules" });
  const type = TYPES[channel.type];
  if (type) badges.push({ kind: type[0], label: type[1] });
  const shown = badges.filter(({ kind }) => settings[kind] !== false);
  return settings.single === true ? shown.slice(0, 1) : shown;
}
