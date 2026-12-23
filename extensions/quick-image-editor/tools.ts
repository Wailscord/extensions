import { mediaUrl, type ExtensionContext } from "@wailscord/api";
import { loadAttachment } from "../../shared/messages";
import { BUBBLE, type BubbleOptions } from "./bubble";
import { makeBubble, makePetpet } from "./images";
import { PETPET, type PetpetOptions } from "./petpet";

interface Target {
  channel_id: string;
  user_id?: string;
  attachment?: string[];
  text?: string;
}

type Limits<T> = { [K in keyof T]?: [min: number, max: number] };

export function withDefaults<T extends object>(standard: T, given: Partial<Record<keyof T, unknown>>, limits: Limits<T>): T {
  const options = { ...standard };
  for (const key of Object.keys(standard) as (keyof T)[]) {
    const value = given[key], range = limits[key];
    if (value === undefined) continue;
    if (range && (typeof value !== "number" || !(value >= range[0] && value <= range[1]))) throw new Error(`${String(key)} has to be a number from ${range[0]} to ${range[1]}.`);
    options[key] = value as T[keyof T];
  }
  return options;
}

const PETPET_LIMITS: Limits<PetpetOptions> = { speed: [5, 50], size: [48, 512], scale: [50, 150], x: [-50, 50], y: [-50, 50] };
const BUBBLE_LIMITS: Limits<BubbleOptions> = { tail: [0, 100], height: [10, 60] };

export function registerTools(ctx: ExtensionContext) {
  const { data, discord, tools } = ctx;

  async function picture({ channel_id, user_id, attachment }: Target): Promise<{ blob: Blob; name: string }> {
    if (!user_id === !attachment) throw new Error("Give either user_id or attachment.");
    let address: string, name = "avatar.png";
    if (user_id) {
      if (!data.getUser(user_id)) throw new Error("The client doesn't know this user.");
      address = data.getAvatarUrl(user_id, data.getChannel(channel_id)?.guild_id).replace(/([?&]size=)\d+/, "$1512");
    } else {
      const file = await loadAttachment(ctx, attachment ?? []);
      if (!file.content_type?.startsWith("image/")) throw new Error("This file is not a picture.");
      address = file.url;
      name = file.filename;
    }
    const answer = await fetch(mediaUrl(address));
    if (!answer.ok) throw new Error(`Discord answered with status ${answer.status}.`);
    return { blob: await answer.blob(), name };
  }

  async function send({ channel_id, text }: Target, file: File) {
    const { id } = await discord.sendMessage(channel_id, { content: text, files: [{ file }] });
    return { message_id: id, filename: file.name, size: file.size };
  }

  tools.handle<Target & Partial<PetpetOptions>>("send_petpet", async ({ arguments: args }) => {
    const options = withDefaults(PETPET, args, PETPET_LIMITS), { blob, name } = await picture(args);
    return send(args, await makePetpet(blob, name, { ...options, size: Math.round(options.size) }));
  });
  tools.handle<Target & Partial<BubbleOptions>>("send_speech_bubble", async ({ arguments: args }) => {
    const options = withDefaults(BUBBLE, args, BUBBLE_LIMITS), { blob, name } = await picture(args);
    return send(args, await makeBubble(blob, name, options));
  });
}
