import { AttachmentButton, defineExtension, type AttachmentContext } from "@wailscord/api";
import { StarIcon, StarOutlineIcon } from "@wailscord/api/icons";
import { openSaved } from "../../shared/saved";
import { Picker } from "./Picker";
import { fromAttachment, fromEmbeds, hasFavorite, isGif, toggleFavorites, withoutSignature, type Favorite } from "./favorites";
import { Links } from "./links";
import { registerTools } from "./tools";
import "./style.css";

const ADD = "Add to Favorites", REMOVE = "Remove from Favorites";

export default defineExtension(async (ctx) => {
  const { ui } = ctx;
  const favorites = await openSaved<Favorite[]>(ctx, "favorites", []);
  const links = new Links(ctx.files);
  const isSaved = (items: readonly Favorite[]) => items.every(({ url }) => hasFavorite(favorites.get(), url));

  async function toggle(items: Favorite[]) {
    const saved = isSaved(items);
    try {
      await favorites.set(toggleFavorites(favorites.get(), items));
      ui.toast(saved ? "Removed from favorites" : "Added to favorites", { kind: "success" });
    } catch {
      ui.toast("The change was not saved.", { kind: "error" });
    }
  }

  function Star({ attachment, channelId, messageId }: AttachmentContext) {
    const saved = hasFavorite(favorites.use(), withoutSignature(attachment.url));
    if (isGif(attachment)) return null;
    const Icon = saved ? StarIcon : StarOutlineIcon;
    return <AttachmentButton label={saved ? REMOVE : ADD} pressed={saved} onClick={(event) => {
      event.stopPropagation();
      void toggle([fromAttachment(attachment, [channelId, messageId], Date.now())]);
    }}><Icon size="sm" className={saved ? "favorite-anything-saved" : undefined} /></AttachmentButton>;
  }

  ui.addSlot("attachment.actions", Star);
  ui.addContextMenuItem("attachment", {
    id: "favorite",
    label: ({ attachment }) => hasFavorite(favorites.get(), withoutSignature(attachment.url)) ? REMOVE : ADD,
    icon: StarIcon,
    visible: ({ attachment }) => !isGif(attachment),
    onSelect: ({ attachment, channelId, messageId }) => toggle([fromAttachment(attachment, [channelId, messageId], Date.now())]),
  });
  ui.addContextMenuItem("message", {
    id: "favorite-media",
    label: ({ message }) => isSaved(fromEmbeds(message.embeds, 0)) ? "Remove Media from Favorites" : "Add Media to Favorites",
    icon: StarIcon,
    visible: ({ message }) => fromEmbeds(message.embeds, 0).length > 0,
    onSelect: ({ message }) => toggle(fromEmbeds(message.embeds, Date.now())),
  });
  ui.addPickerTab({ id: "files", label: "Favorites", component: (props) => <Picker {...props} ctx={ctx} favorites={favorites} links={links} /> });

  registerTools(ctx, favorites, links);
});
