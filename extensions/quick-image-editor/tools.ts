import { mediaUrl, type ExtensionContext } from "@wailscord/api";
import { loadAttachment } from "../../shared/messages";
import { BUBBLE, bubble, flipped, withRoom, type BubbleOptions } from "./bubble";
import { ARROWS, CIRCLE, circle, type CircleOptions, type Hex } from "./circle";
import { GEOMETRY, SPINS, geometry, type GeometryOptions } from "./geometry";
import { makeLoop, makeStill } from "./images";
import type { Loop } from "./loop";
import { PETPET, petpet, type PetpetOptions } from "./petpet";
import { SHAPES } from "./shapes3d";
import { AXES, SPINNING, spinning, type SpinningOptions } from "./spinning";
import { SPONGECUBE, spongecube, type SpongecubeOptions } from "./spongecube";

interface Target {
  channel_id: string;
  user_id?: string;
  attachment?: string[];
  text?: string;
}

type Rule = readonly [min: number, max: number] | readonly string[] | RegExp;
type Rules<T> = { [K in keyof T]?: Rule };

const argumentOf = (option: string) => option.replaceAll(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);

function problemWith(value: unknown, rule: Rule): string | undefined {
  if (rule instanceof RegExp) return typeof value === "string" && rule.test(value) ? undefined : `${rule === FILL ? "transparent, discord or " : ""}a color such as #ff0000`;
  const [first, last] = rule;
  if (typeof first === "string") return (rule as readonly unknown[]).includes(value) ? undefined : `one of ${rule.join(", ")}`;
  return typeof value === "number" && value >= first && value <= Number(last) ? undefined : `a number from ${first} to ${last}`;
}

export function withDefaults<T extends object>(standard: T, given: object, rules: Rules<T>): T {
  const options = { ...standard }, values = given as Record<string, unknown>;
  for (const key of Object.keys(rules) as (keyof T & string)[]) {
    const name = argumentOf(key), value = values[name], rule = rules[key];
    if (value === undefined || !rule) continue;
    const problem = problemWith(value, rule);
    if (problem) throw new Error(`${name} has to be ${problem}.`);
    options[key] = value as T[typeof key];
  }
  return options;
}

const COLOR = /^#[0-9a-f]{6}$/i, FILL = /^(transparent|discord|#[0-9a-fA-F]{6})$/;
const PETPET_RULES: Rules<PetpetOptions> = { speed: [5, 50], size: [48, 512], scale: [20, 200], x: [-80, 80], y: [-100, 80], handX: [-100, 100], handY: [-100, 100], handScale: [20, 200] };
const GEOMETRY_RULES: Rules<GeometryOptions> = { shape: SHAPES, spin: SPINS, tilt: [-90, 90], zoom: [20, 200], seconds: [1, 6], size: [48, 512], fill: FILL };
const SPINNING_RULES: Rules<SpinningOptions> = { spin: AXES, seconds: [1, 6], size: [48, 512], fill: FILL };
const SPONGECUBE_RULES: Rules<SpongecubeOptions> = { speed: [5, 30], size: [48, 512], fill: FILL };
const CIRCLE_RULES: Rules<CircleOptions> = {
  x: [0, 100], y: [0, 100], width: [4, 150], height: [4, 150], line: [0.5, 8], color: COLOR, captionX: [0, 100], captionY: [0, 100],
  captionSize: [3, 50], captionColor: COLOR, inner: [0, 150], outer: [0, 150], strength: [10, 100],
};

interface BubbleArguments {
  side: BubbleOptions["side"];
  tail: number;
  height: number;
  fill: BubbleOptions["fill"];
  room: number;
  room_color?: Hex;
}

export function bubbleFrom(given: Partial<BubbleArguments>): BubbleOptions {
  const { side, tail, height, fill, room } = withDefaults<Omit<BubbleArguments, "room_color">>({ side: "above", tail: BUBBLE.tailX, height: BUBBLE.height / 2, fill: BUBBLE.fill, room: 0 }, given,
    { side: ["above", "below"], tail: [0, 100], height: [10, 60], fill: FILL, room: [0, 100] });
  if (given.room_color && !COLOR.test(given.room_color)) throw new Error("room_color has to be a color such as #ff0000.");
  const tailY = height + (100 - height) * 0.4;
  return withRoom(flipped({ ...BUBBLE, height: 2 * height, tailX: tail, tailY, fill, roomFill: given.room_color ?? "repeat" }, side), room);
}

export function circleFrom(given: { caption?: string; arrows?: number; deep_fry?: boolean }): CircleOptions {
  const options = withDefaults(CIRCLE, given, CIRCLE_RULES), { arrows = 2, caption = CIRCLE.caption, deep_fry = false } = given;
  if (!(arrows >= 0 && arrows <= ARROWS.length)) throw new Error(`arrows has to be a number from 0 to ${ARROWS.length}.`);
  const across = options.x > 50, spots = ARROWS.map(({ x, y }) => ({ x: across ? 100 - x : x, y }));
  return { ...options, caption, arrows: spots.slice(0, Math.round(arrows)), fry: deep_fry };
}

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

  function handle<T extends object>(name: string, read: (args: object) => T, make: (source: Blob, name: string, options: T) => Promise<File>) {
    tools.handle<Target>(name, async ({ arguments: args }) => {
      const options = read(args), { blob, name } = await picture(args);
      return send(args, await make(blob, name, options));
    });
  }

  function handleLoop<T extends object & { size: number }>(name: string, loop: Loop<T>, standard: T, rules: Rules<T>) {
    handle(name, (args) => {
      const options = withDefaults(standard, args, rules);
      return { ...options, size: Math.round(options.size) };
    }, (...source) => makeLoop(loop, ...source));
  }

  handleLoop("send_petpet", petpet, PETPET, PETPET_RULES);
  handleLoop("send_spinning", spinning, SPINNING, SPINNING_RULES);
  handleLoop("send_geometry", geometry, GEOMETRY, GEOMETRY_RULES);
  handleLoop("send_spongecube", spongecube, SPONGECUBE, SPONGECUBE_RULES);
  handle("send_speech_bubble", bubbleFrom, (...source) => makeStill(bubble, ...source));
  handle("send_unnecessary_circle", circleFrom, (...source) => makeStill(circle, ...source));
}
