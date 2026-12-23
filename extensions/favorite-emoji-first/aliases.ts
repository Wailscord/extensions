import type { PickableEmoji } from "@wailscord/api";
import { changeOutsideCode } from "../../shared/code";

export type Aliases = Readonly<Record<string, string>>;

export const emojiKey = (emoji: PickableEmoji) => emoji.type === "custom" ? emoji.id : emoji.names[0];
export const emojiName = (emoji: PickableEmoji) => emoji.type === "custom" ? emoji.name : emoji.names[0];

export function readAlias(input: string): string | undefined {
  const alias = input.trim().replaceAll(/^:+|:+$/g, "").toLowerCase();
  return /^[a-z0-9_]{2,32}$/.test(alias) ? alias : undefined;
}

export function withAlias(aliases: Aliases, alias: string, key?: string): Aliases {
  const { [alias]: _, ...others } = aliases;
  return key ? { ...others, [alias]: key } : others;
}

export function arrangeEmojis(found: PickableEmoji[], query: string, favorites: readonly PickableEmoji[], aliases: Aliases, resolve: (key: string) => PickableEmoji | undefined): PickableEmoji[] {
  const text = query.toLowerCase();
  const exact: PickableEmoji[] = [], started: PickableEmoji[] = [];
  for (const [alias, key] of Object.entries(aliases)) {
    if (!alias.startsWith(text)) continue;
    const emoji = resolve(key);
    if (emoji) (alias === text ? exact : started).push(emoji);
  }
  if (!favorites.length && !exact.length && !started.length) return found;
  const liked = new Set(favorites.map(emojiKey));
  const ordered = new Map<string, PickableEmoji>();
  for (const emoji of [...exact, ...found.filter((item) => liked.has(emojiKey(item))), ...started, ...found]) {
    const key = emojiKey(emoji);
    if (!ordered.has(key)) ordered.set(key, emoji);
  }
  return [...ordered.values()];
}

export function replaceAliases(text: string, aliases: Aliases, resolve: (key: string) => PickableEmoji | undefined): string {
  return changeOutsideCode(text, (part) => part.replaceAll(/(?<!<a?):(\w{2,32}):(?!\d)/g, (whole, name: string) => {
    const alias = name.toLowerCase();
    const emoji = Object.hasOwn(aliases, alias) ? resolve(aliases[alias]) : undefined;
    if (!emoji) return whole;
    return emoji.type === "custom" ? `<${emoji.animated ? "a" : ""}:${emoji.name}:${emoji.id}>` : emoji.surrogates;
  }));
}
