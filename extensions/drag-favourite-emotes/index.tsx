import { useSyncExternalStore } from "react";
import { Modal, defineExtension } from "@wailscord/api";
import { StarIcon } from "@wailscord/api/icons";
import { Arrange, emojiPicture } from "./Arrange";
import { CELL, Dragger } from "./dragger";
import { emojiKey, moveBeside } from "./order";
import "./style.css";

export default defineExtension((ctx) => {
  const { data, favorites, hooks, ui } = ctx;
  const dragger = new Dragger((key, target, after) => {
    const next = moveBeside(data.getFavoriteEmojis().map(emojiKey), key, target, after);
    if (next) favorites.setEmojiOrder(next);
  });

  function DraggedEmoji() {
    const view = useSyncExternalStore(dragger.subscribe, dragger.get);
    if (!view) return null;
    const { picture, x, y, marker } = view;
    return <div className="drag-favourite-emotes-layer" aria-hidden>
      {marker && <div className="drag-favourite-emotes-marker" style={{ left: marker.x, top: marker.y, height: marker.height }} />}
      <img src={picture} alt="" style={{ left: x, top: y }} />
    </div>;
  }

  hooks.add("emoji.cell", (attributes, { emoji, id, section }) => {
    if (section !== "favorites") return attributes;
    const own = { [CELL]: id, onPointerDown: (event: React.PointerEvent<HTMLElement>) => dragger.start(event, id, emojiPicture(emoji)) };
    return { ...attributes, ...own };
  });
  ui.addSlot("app.overlays", DraggedEmoji);
  ui.addContextMenuItem("emoji", {
    id: "arrange-favorites",
    label: "Arrange Favorites",
    icon: StarIcon,
    visible: () => data.getFavoriteEmojis().length > 1,
    onSelect: () => { ui.openModal((close) => <Modal title="Arrange Favorites" onClose={close}><Arrange ctx={ctx} onSaved={close} /></Modal>); },
  });
  ui.addSettingsSection({ id: "favorites", label: "Favorite Emoji", component: () => <Arrange ctx={ctx} /> });
  return dragger.cancel;
});
