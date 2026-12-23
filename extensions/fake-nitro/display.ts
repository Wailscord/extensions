import type { Embed, Message, StickerItem } from "@wailscord/api";
import { changeOutsideCode } from "../../shared/code";

export interface Known {
  emoji(id: string): { name: string; animated: boolean } | undefined;
  sticker(id: string): StickerItem | undefined;
}

const ADDRESS = String.raw`https:\/\/(?:cdn\.discordapp\.com|media\.discordapp\.net)\/(emojis|stickers)\/(\d{17,20})\.(png|webp|gif)(\?[^\s()<>]*)?`;
const LINK = new RegExp(String.raw`\[([^\][\n]+)\]\(${ADDRESS}\)|(?<![<(\w])${ADDRESS}(?![\w)>])`, "g");
const FILE = new RegExp(`^${ADDRESS}$`);
const STICKER_FORMAT: Record<string, number> = { png: 1, webp: 1, gif: 4 };

const emojiName = (...names: (string | null | undefined)[]) => names.find((name) => name && /^\w{2,32}$/.test(name)) ?? "emoji";

function shownFile(embed: Embed): string | undefined {
  if (embed.type !== "image" && embed.type !== "gifv") return;
  return FILE.exec(embed.url ?? embed.thumbnail?.url ?? embed.image?.url ?? "")?.[2];
}

export function showFakes(message: Message, known: Known): Message {
  if (!/\/(?:emojis|stickers)\/\d/.test(message.content)) return message;
  const replaced = new Set<string>();
  const stickers = new Map<string, StickerItem>();
  const text = changeOutsideCode(message.content, (part) => part.replaceAll(LINK, (_link, ...groups: (string | undefined)[]) => {
    const [label] = groups;
    const [folder, id = "", extension = "", query = ""] = groups[1] ? groups.slice(1, 5) : groups.slice(5, 9);
    const params = new URLSearchParams(query);
    replaced.add(id);
    if (folder === "stickers") {
      stickers.set(id, known.sticker(id) ?? { id, name: params.get("name") || label || "Sticker", format_type: STICKER_FORMAT[extension] });
      return "";
    }
    const emoji = known.emoji(id);
    const animated = emoji?.animated ?? (extension === "gif" || params.get("animated") === "true");
    return `<${animated ? "a" : ""}:${emojiName(emoji?.name, params.get("name"), label)}:${id}>`;
  }));
  if (!replaced.size) return message;
  return {
    ...message,
    content: stickers.size ? text.trim() : text,
    embeds: message.embeds.filter((embed) => !replaced.has(shownFile(embed) ?? "")),
    ...stickers.size ? { sticker_items: [...message.sticker_items ?? [], ...stickers.values()] } : {},
  };
}
