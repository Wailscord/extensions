import type { ExtensionContext } from "@wailscord/api";
import { loadAttachment } from "../../shared/messages";
import type { Saved } from "../../shared/saved";
import { favoritesFrom, findBySource, findFavorites, fromAttachment, keepFavorite, type Favorite, type Kind } from "./favorites";
import type { Links } from "./links";

export function registerTools(ctx: Pick<ExtensionContext, "data" | "discord" | "tools">, favorites: Saved<Favorite[]>, links: Pick<Links, "get">) {
  const { discord, tools } = ctx;
  const find = (ids: readonly string[]) => {
    const found = findBySource(favorites.get(), ids);
    if (!found) throw new Error("This file is not a favorite.");
    return found;
  };
  tools.handle<{ query?: string; kind?: Kind }>("list", ({ arguments: { query = "", kind }, targets: [channel] = [] }) => {
    if (channel.historyDenied) throw new Error("You can't read the messages of this channel.");
    return findFavorites(favoritesFrom(favorites.get(), channel.ids[0]), query, kind).map(({ source, name, kind, size, width, height, addedAt }) =>
      ({ attachment: source, name, kind, size, width, height, added: new Date(addedAt).toISOString() }));
  });
  tools.handle("add", async ({ targets: [file] = [] }) => {
    const item = fromAttachment(await loadAttachment(ctx, file.ids), file.ids, Date.now());
    await favorites.set(keepFavorite(favorites.get(), item));
    return { attachment: item.source, name: item.name };
  });
  tools.handle("remove", async ({ targets: [file] = [] }) => {
    const item = find(file.ids);
    await favorites.set(favorites.get().filter((other) => other !== item));
    return { removed: item.name };
  });
  tools.handle("send", async ({ targets: [file, channel] = [] }) => {
    const message = await discord.sendMessage(channel.ids[0], { content: await links.get(find(file.ids).url) });
    return { message_id: message.id };
  });
}
