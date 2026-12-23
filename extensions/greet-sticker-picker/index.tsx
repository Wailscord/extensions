import { StickerImage, defineExtension } from "@wailscord/api";
import { GREETINGS } from "./stickers";

export default defineExtension(({ ui }) => {
  for (const { label, sticker } of GREETINGS) {
    ui.addContextMenuItem("greeting", {
      id: `greet-${sticker.id}`,
      label,
      icon: ({ size = 24 }) => <StickerImage sticker={sticker} size={size} />,
      visible: ({ stickers }) => stickers.some(({ id }) => id === sticker.id),
      onSelect: ({ greet }) => greet(sticker.id),
    });
  }
});
