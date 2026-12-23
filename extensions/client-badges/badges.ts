export interface Badge {
  tooltip: string;
  mod: string;
  badge: string;
}

export type Badges = Map<string, Badge[]>;

export function parseBadges(value: unknown): Badges {
  const { users } = value as { users?: Record<string, Partial<Badge>[]> };
  const badges: Badges = new Map();
  for (const [id, entries] of Object.entries(users ?? {})) {
    const valid = entries.filter((entry): entry is Badge => typeof entry.tooltip === "string" && typeof entry.mod === "string" && /^https:\/\//.test(entry.badge ?? ""));
    if (valid.length) badges.set(id, valid);
  }
  return badges;
}

export const isShared = (address: string) => address.startsWith("https://badges.equicord.org/");

export function hiddenMods(text: unknown): Set<string> {
  return new Set(String(text ?? "").split(",").map((mod) => mod.toLowerCase().replaceAll(/[^a-z0-9]/g, "")).filter(Boolean));
}
