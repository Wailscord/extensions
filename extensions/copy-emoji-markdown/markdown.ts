import type { Emoji } from "@wailscord/api";

export function emojiMarkdown({ id, name, animated }: Pick<Emoji, "id" | "name" | "animated">, standardName?: string): string {
  if (id) return `<${animated ? "a" : ""}:${name}:${id}>`;
  return standardName ? `:${standardName}:` : name ?? "";
}
