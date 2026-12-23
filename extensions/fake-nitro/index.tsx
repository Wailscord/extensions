import { Permissions, defineExtension, isPrivateChannel } from "@wailscord/api";
import { showFakes, type Known } from "./display";
import { replaceEmojis, stickerLink, type LinkStyle } from "./links";

export default defineExtension(({ data, hooks, settings }) => {
  const on = (key: string) => settings.get()[key] !== false;
  const style = (size: string): LinkStyle => {
    const { linkText, [size]: pixels, masked } = settings.get();
    return { size: String(pixels), masked: masked !== false, text: String(linkText ?? "") };
  };
  const linksShow = (channelId?: string) => {
    const channel = channelId ? data.getChannel(channelId) : undefined;
    return !channel || isPrivateChannel(channel) || data.hasPermission(Permissions.EMBED_LINKS, channel.id);
  };
  const needsLink = (id: string, channelId?: string) => data.getEmojiAccess(id, channelId) === "nitro";
  const known: Known = {
    emoji: (id) => {
      const emoji = data.getEmoji(id);
      return emoji?.type === "custom" ? emoji : undefined;
    },
    sticker: (id) => {
      for (const guild of data.getGuilds()) {
        const found = data.getStickers(guild.id).find((sticker) => sticker.id === id);
        if (found) return found;
      }
    },
  };

  hooks.add("emoji.locked", (locked, { emoji, channelId }) =>
    locked && !(on("emoji") && emoji.type === "custom" && linksShow(channelId) && needsLink(emoji.id, channelId)));
  hooks.add("message.content", (content, { channelId }) =>
    on("emoji") && linksShow(channelId) ? replaceEmojis(content, style("emojiSize"), (id) => needsLink(id, channelId)) : content);
  hooks.add("sticker.text", (text, { sticker, channelId }) =>
    text ?? (on("stickers") && linksShow(channelId) ? stickerLink(sticker, style("stickerSize")) : undefined));
  hooks.add("message.display", (message) => on("show") ? showFakes(message, known) : message);
  hooks.add("theme.unlocked", (unlocked) => unlocked || on("themes"));
  hooks.add("stream.unlocked", (unlocked) => unlocked || on("streams"));
});
