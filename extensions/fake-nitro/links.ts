import { changeOutsideCode } from "../../shared/code";

export interface LinkStyle {
  size: string;
  masked: boolean;
  text: string;
}

export interface SentEmoji {
  id: string;
  name: string;
  animated: boolean;
}

const TOKEN = /(?<!\\)<(a?):(\w+):(\d{17,20})>/g;
const STICKER_FILES: Record<number, string> = { 1: "png", 2: "png", 4: "gif" };

function styled(address: string, name: string, { size, masked, text }: LinkStyle): string {
  const url = `${address}?${new URLSearchParams({ size, name, lossless: "true" })}`;
  if (!masked) return url;
  return `[${text.replaceAll("{{NAME}}", name).replaceAll(/[[\]\n]/g, "").trim() || name}](${url})`;
}

export const emojiLink = ({ id, name, animated }: SentEmoji, style: LinkStyle) =>
  styled(`https://cdn.discordapp.com/emojis/${id}.${animated ? "gif" : "webp"}`, name, style);

export function stickerLink({ id, name, format_type }: { id: string; name: string; format_type: number }, style: LinkStyle): string | undefined {
  const extension = STICKER_FILES[format_type];
  return extension && styled(`https://media.discordapp.net/stickers/${id}.${extension}`, name, style);
}

export function replaceEmojis(content: string, style: LinkStyle, needsLink: (id: string) => boolean): string {
  return changeOutsideCode(content, (part) => part.replaceAll(TOKEN, (token, animated: string, name: string, id: string, offset: number) => {
    if (!needsLink(id)) return token;
    const link = emojiLink({ id, name, animated: animated !== "" }, style);
    if (style.masked) return link;
    const before = part[offset - 1], after = part[offset + token.length];
    return `${before === undefined || /\s/.test(before) ? "" : " "}${link}${after === undefined || /\s/.test(after) ? "" : " "}`;
  }));
}
