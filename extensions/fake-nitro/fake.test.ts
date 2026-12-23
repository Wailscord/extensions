import type { Message } from "@wailscord/api";
import { expect, test } from "vitest";
import { showFakes, type Known } from "./display";
import { emojiLink, replaceEmojis, stickerLink, type LinkStyle } from "./links";

const cat = "100000000000000001", dog = "100000000000000002";
const style: LinkStyle = { size: "48", masked: true, text: "{{NAME}}" };
const plain = { ...style, masked: false };
const catLink = `https://cdn.discordapp.com/emojis/${cat}.webp?size=48&name=cat&lossless=true`;
const nobody: Known = { emoji: () => undefined, sticker: () => undefined };
const message = (content: string, more: Partial<Message> = {}) => ({ id: "1", content, embeds: [], ...more }) as unknown as Message;

test("only emoji that need it become links", () => {
  const text = `hi <:cat:${cat}> <a:dog:${dog}>`;
  expect(replaceEmojis(text, style, (id) => id === cat)).toBe(`hi [cat](${catLink}) <a:dog:${dog}>`);
  expect(replaceEmojis(text, style, () => false)).toBe(text);
});

test("code and escaped emoji stay as they are", () => {
  const text = `\`<:cat:${cat}>\` \\<:cat:${cat}>`;
  expect(replaceEmojis(text, style, () => true)).toBe(text);
});

test("plain links get spaces around them, otherwise they break", () => {
  expect(replaceEmojis(`a<:cat:${cat}><:cat:${cat}>`, plain, () => true)).toBe(`a ${catLink}  ${catLink}`);
});

test("link text can't break the link", () => {
  expect(emojiLink({ id: cat, name: "cat", animated: false }, { ...style, text: "my ]({{NAME}}" })).toBe(`[my (cat](${catLink})`);
  expect(emojiLink({ id: cat, name: "cat", animated: true }, { ...style, text: " " })).toMatch(/^\[cat\]\(.*\.gif\?/);
});

test("stickers keep their format, and Lottie ones have no picture to link", () => {
  expect(stickerLink({ id: dog, name: "good dog", format_type: 4 }, { ...plain, size: "160" })).toBe(`https://media.discordapp.net/stickers/${dog}.gif?size=160&name=good+dog&lossless=true`);
  expect(stickerLink({ id: dog, name: "x", format_type: 3 }, style)).toBeUndefined();
});

test("what the extension sends shows as an emoji again, without its embed", () => {
  const embeds = [{ type: "image", url: catLink }, { type: "image", url: "https://example.com/a.png" }];
  for (const look of [style, plain]) {
    const sent = replaceEmojis(`hi <:cat:${cat}>`, look, () => true);
    expect(showFakes(message(sent, { embeds }), nobody)).toMatchObject({ content: `hi <:cat:${cat}>`, embeds: [embeds[1]] });
  }
  expect(showFakes(message(`<a:cat:${cat}> [x](${catLink})`), { ...nobody, emoji: () => ({ name: "real", animated: true }) }).content).toBe(`<a:cat:${cat}> <a:real:${cat}>`);
});

test("a sticker link shows as a sticker", () => {
  const link = stickerLink({ id: dog, name: "good dog", format_type: 1 }, style);
  expect(showFakes(message(`look ${link}`), nobody)).toMatchObject({ content: "look", sticker_items: [{ id: dog, name: "good dog", format_type: 1 }] });
});

test("other messages, code and links without a preview stay the same object", () => {
  for (const content of ["hello", `\`${catLink}\``, `<${catLink}>`, "https://example.com/emojis/1.png"]) {
    const original = message(content);
    expect(showFakes(original, nobody)).toBe(original);
  }
});
