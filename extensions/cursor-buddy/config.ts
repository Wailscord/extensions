export const PRESETS = { neko: "Neko", ghost: "Ghost", slime: "Slime", bee: "Bee" } as const;
export const MOTIONS = { follow: "Follow the cursor", stick: "Stay beside the cursor", corner: "Sit in the corner" } as const;
export const ANIMATIONS = { none: "None", bob: "Bob", wiggle: "Wiggle", spin: "Spin" } as const;

export type Preset = keyof typeof PRESETS;
export type Motion = keyof typeof MOTIONS;
export type Animation = keyof typeof ANIMATIONS;
export type Buddy =
  | { kind: "preset"; preset: Preset }
  | { kind: "emoji"; text: string }
  | { kind: "picture"; url: string; name: string; frames?: number };

export interface Config {
  enabled: boolean;
  buddy: Buddy;
  size: number;
  speed: number;
  distance: number;
  motion: Motion;
  animation: Animation;
}

export const DEFAULTS: Config = { enabled: true, buddy: { kind: "preset", preset: "neko" }, size: 32, speed: 10, distance: 32, motion: "follow", animation: "none" };
export const LIMITS = { size: [16, 160], speed: [1, 40], distance: [0, 200] } as const;

const clamp = (value: number, [low, high]: readonly [number, number]) => Math.min(high, Math.max(low, Math.round(value)));

export function withChange(config: Config, change: Partial<Config>): Config {
  const next = { ...config, ...Object.fromEntries(Object.entries(change).filter(([, value]) => value !== undefined)) } as Config;
  if (!(next.motion in MOTIONS)) throw new Error(`Unknown motion ${next.motion}.`);
  if (!(next.animation in ANIMATIONS)) throw new Error(`Unknown animation ${next.animation}.`);
  return { ...next, size: clamp(next.size, LIMITS.size), speed: clamp(next.speed, LIMITS.speed), distance: clamp(next.distance, LIMITS.distance) };
}

export function describe({ buddy }: Config): string {
  return buddy.kind === "preset" ? PRESETS[buddy.preset] : buddy.kind === "emoji" ? buddy.text : buddy.name;
}
