import { defineExtension } from "@wailscord/api";
import { TextIcon } from "@wailscord/api/icons";
import { openSaved } from "../../shared/saved";
import { AliasModal, AliasPage } from "./AliasPage";
import { arrangeEmojis, emojiKey, emojiName, readAlias, replaceAliases, withAlias, type Aliases } from "./aliases";
import "./style.css";

function checkedAlias(input: string): string {
  const alias = readAlias(input);
  if (!alias) throw new Error("An alias has 2 to 32 letters, digits or underscores.");
  return alias;
}

export default defineExtension(async (ctx) => {
  const { data, hooks, settings, tools, ui } = ctx;
  const aliases = await openSaved<Aliases>(ctx, "aliases", {});
  hooks.add("emoji.suggestions", (found, { query }) =>
    arrangeEmojis(found, query, settings.get().favorites === false ? [] : data.getFavoriteEmojis(), aliases.get(), data.getEmoji));
  hooks.add("message.content", (text) => replaceAliases(text, aliases.get(), data.getEmoji));
  ui.addSettingsSection({ id: "aliases", label: "Emoji Aliases", component: () => <AliasPage ctx={ctx} aliases={aliases} /> });
  ui.addContextMenuItem("emoji", {
    id: "set-alias",
    label: "Add Alias",
    icon: TextIcon,
    visible: ({ emoji }) => !!emoji.id,
    onSelect: ({ emoji: { id } }) => {
      const emoji = id && data.getEmoji(id);
      if (emoji) ui.openModal((close) => <AliasModal ctx={ctx} aliases={aliases} emoji={emoji} close={close} />);
    },
  });
  tools.handle("list_aliases", () => Object.entries(aliases.get()).map(([alias, key]) => {
    const emoji = data.getEmoji(key);
    return { alias, emoji: emoji && emojiName(emoji), custom: emoji?.type === "custom", available: !!emoji };
  }));
  tools.handle<{ alias: string; emoji?: string; emoji_id?: string }>("set_alias", async ({ arguments: { alias: input, emoji: name, emoji_id: id } }) => {
    const alias = checkedAlias(input);
    if (!name === !id) throw new Error("Pass either emoji or emoji_id.");
    const emoji = data.getEmoji(id ?? name?.trim().replaceAll(":", "") ?? "");
    if (!emoji || !id && emoji.type === "custom") throw new Error("There is no such emoji.");
    await aliases.set(withAlias(aliases.get(), alias, emojiKey(emoji)));
    return { alias, emoji: emojiName(emoji) };
  });
  tools.handle<{ alias: string }>("remove_alias", async ({ arguments: { alias: input } }) => {
    const alias = checkedAlias(input);
    if (!Object.hasOwn(aliases.get(), alias)) throw new Error(`There is no alias ${alias}.`);
    await aliases.set(withAlias(aliases.get(), alias));
    return { removed: alias };
  });
});
