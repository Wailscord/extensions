import { emojiUrl, stickerUrl, type ExtensionContext } from "@wailscord/api";
import { ANIMATIONS, LIMITS, MOTIONS, PRESETS, describe, type Animation, type Buddy, type Motion, type Preset } from "./config";
import type { BuddyManager } from "./manager";

interface SetArguments {
  sprite?: Preset;
  emoji?: string;
  emoji_id?: string;
  sticker_id?: string;
  picture_url?: string;
  frames?: number;
  size?: number;
  speed?: number;
  distance?: number;
  motion?: Motion;
  animation?: Animation;
}

function buddyFrom({ sprite, emoji, emoji_id, sticker_id, picture_url, frames }: SetArguments, data: ExtensionContext["data"]): Buddy | undefined {
  if ([sprite, emoji, emoji_id, sticker_id, picture_url].filter((value) => value !== undefined).length > 1) throw new Error("Choose only one look.");
  if (sprite) {
    if (!(sprite in PRESETS)) throw new Error(`Unknown sprite ${sprite}.`);
    return { kind: "preset", preset: sprite };
  }
  if (emoji) return { kind: "emoji", text: emoji.trim().slice(0, 16) };
  if (emoji_id) {
    const known = data.getEmoji(emoji_id);
    if (known?.type !== "custom") throw new Error("There is no such emoji.");
    return { kind: "picture", name: known.name, url: emojiUrl(known.id, { animated: known.animated, size: 96 }) };
  }
  if (sticker_id) return { kind: "picture", name: "Sticker", url: stickerUrl({ id: sticker_id, format_type: 1 }, 160) };
  if (!picture_url) return;
  if (!/^https?:$/.test(URL.parse(picture_url)?.protocol ?? "")) throw new Error("picture_url needs an address that starts with https://.");
  return { kind: "picture", name: "Picture", url: picture_url, frames };
}

export function registerTools({ data, tools }: ExtensionContext, manager: BuddyManager) {
  const status = () => {
    const { enabled, size, speed, distance, motion, animation } = manager.get();
    return { shown: enabled, look: describe(manager.get()), size, speed, distance, motion, animation };
  };
  tools.handle("get_buddy", () => ({ ...status(), sprites: Object.keys(PRESETS), motions: MOTIONS, animations: Object.keys(ANIMATIONS), limits: LIMITS }));
  tools.handle<SetArguments>("set_buddy", async ({ arguments: args }) => {
    const { size, speed, distance, motion, animation } = args;
    await manager.save({ enabled: true, buddy: buddyFrom(args, data), size, speed, distance, motion, animation });
    return status();
  });
  tools.handle("hide_buddy", async () => {
    await manager.save({ enabled: false });
    return status();
  });
}
