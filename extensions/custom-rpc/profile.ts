export const ACTIVITY_TYPES = { playing: 0, streaming: 1, listening: 2, watching: 3, competing: 5 } as const;
export type ActivityType = keyof typeof ACTIVITY_TYPES;
export type TimeMode = "none" | "now" | "today" | "custom";

export interface Profile {
  id: string;
  label: string;
  name: string;
  type: ActivityType;
  applicationId?: string;
  details?: string;
  detailsUrl?: string;
  state?: string;
  stateUrl?: string;
  streamUrl?: string;
  time: TimeMode;
  start?: number;
  end?: number;
  largeImage?: string;
  largeText?: string;
  largeUrl?: string;
  smallImage?: string;
  smallText?: string;
  smallUrl?: string;
  buttons?: { label: string; url: string }[];
  partySize?: number;
  partyMax?: number;
}

export type Problems = Partial<Record<keyof Profile, string>>;

export const newProfile = (label: string): Profile => ({ id: crypto.randomUUID(), label, name: "", type: "playing", time: "now" });

function isWebUrl(value: string): boolean {
  return /^https?:$/.test(URL.parse(value)?.protocol ?? "");
}

const tooLong = (value: string | undefined, max: number) => (value?.length ?? 0) > max ? `Use at most ${max} characters.` : undefined;
const badUrl = (value: string | undefined) => value && !isWebUrl(value) ? "Enter an address that starts with https://." : undefined;

export function problemsOf(profile: Profile): Problems {
  const { name, applicationId, streamUrl, type, largeImage, smallImage, buttons = [], partySize = 0, partyMax = 0, start, end } = profile;
  const image = (value: string | undefined) => value && !applicationId ? "Pictures need an application ID." : undefined;
  const found: Problems = {
    name: name.trim() ? tooLong(name, 128) : "Enter a name.",
    applicationId: applicationId && !/^\d{17,20}$/.test(applicationId) ? "An application ID has 17 to 20 digits." : undefined,
    details: tooLong(profile.details, 128), state: tooLong(profile.state, 128),
    detailsUrl: badUrl(profile.detailsUrl), stateUrl: badUrl(profile.stateUrl), largeUrl: badUrl(profile.largeUrl), smallUrl: badUrl(profile.smallUrl),
    streamUrl: type === "streaming" && !/^https?:\/\/(?:www\.)?(?:twitch\.tv|youtube\.com|youtu\.be)\/./.test(streamUrl ?? "") ? "Enter a Twitch or YouTube address." : undefined,
    largeImage: image(largeImage), smallImage: image(smallImage),
    buttons: buttons.some(({ label, url }) => !label.trim() || label.length > 32 || !isWebUrl(url)) ? "Each button needs a label of up to 32 characters and a web address." : undefined,
    partyMax: partySize > 0 !== partyMax > 0 || partySize > partyMax ? "Enter both numbers. The first can't be higher." : undefined,
    end: profile.time === "custom" && start && end && end <= start ? "The end has to be after the start." : undefined,
  };
  return Object.fromEntries(Object.entries(found).filter(([, problem]) => problem));
}

function timestamps({ time, start, end }: Profile, now: number) {
  if (time === "now") return { start: now };
  if (time === "today") return { start: new Date(now).setHours(0, 0, 0, 0) };
  if (time === "custom" && (start || end)) return { start, end };
}

export type ResolveImages = (applicationId: string, images: string[]) => Promise<Map<string, string>>;

export async function buildActivity(profile: Profile, now: number, resolve: ResolveImages): Promise<Record<string, unknown>> {
  const { applicationId, largeImage, smallImage, buttons, partySize, partyMax } = profile;
  const wanted = [largeImage, smallImage].flatMap((image) => image || []);
  const images = applicationId && wanted.length ? await resolve(applicationId, wanted) : new Map<string, string>();
  const activity: Record<string, unknown> = {
    name: profile.name.trim(),
    type: ACTIVITY_TYPES[profile.type],
    flags: 1,
    application_id: applicationId || undefined,
    details: profile.details || undefined,
    details_url: profile.detailsUrl || undefined,
    state: profile.state || undefined,
    state_url: profile.stateUrl || undefined,
    url: profile.type === "streaming" ? profile.streamUrl : undefined,
    timestamps: timestamps(profile, now),
    assets: images.size ? {
      large_image: largeImage && images.get(largeImage), large_text: profile.largeText || undefined, large_url: profile.largeUrl || undefined,
      small_image: smallImage && images.get(smallImage), small_text: profile.smallText || undefined, small_url: profile.smallUrl || undefined,
    } : undefined,
    buttons: buttons?.length ? buttons.map(({ label }) => label) : undefined,
    metadata: buttons?.length ? { button_urls: buttons.map(({ url }) => url) } : undefined,
    party: partySize && partyMax ? { size: [partySize, partyMax] } : undefined,
  };
  return JSON.parse(JSON.stringify(activity)) as Record<string, unknown>;
}
