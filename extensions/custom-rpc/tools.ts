import type { ExtensionContext } from "@wailscord/api";
import type { PresenceManager } from "./manager";
import { ACTIVITY_TYPES, newProfile, problemsOf, type ActivityType, type Profile } from "./profile";

interface SetArguments {
  profile?: string;
  name: string;
  type?: ActivityType;
  application_id?: string;
  details?: string;
  state?: string;
  stream_url?: string;
  start?: string;
  end?: string;
  large_image?: string;
  large_text?: string;
  small_image?: string;
  small_text?: string;
  party_size?: number;
  party_max?: number;
  buttons?: { label: string; url: string }[];
}

const time = (value: string | undefined) => {
  if (value === undefined) return;
  const at = Date.parse(value);
  if (!at) throw new Error(`${value} is not an ISO 8601 time.`);
  return at;
};

function toProfile(args: SetArguments, known: Profile | undefined, label: string): Profile {
  if (args.type && !(args.type in ACTIVITY_TYPES)) throw new Error(`Unknown type ${args.type}.`);
  const start = time(args.start), end = time(args.end);
  return {
    ...newProfile(label), id: known?.id ?? crypto.randomUUID(), name: args.name, type: args.type ?? "playing", applicationId: args.application_id,
    details: args.details, state: args.state, streamUrl: args.stream_url, time: start || end ? "custom" : "now", start, end,
    largeImage: args.large_image, largeText: args.large_text, smallImage: args.small_image, smallText: args.small_text,
    partySize: args.party_size, partyMax: args.party_max, buttons: args.buttons,
  };
}

export function registerTools({ tools }: ExtensionContext, manager: PresenceManager) {
  const byLabel = (label: string) => manager.get().profiles.find((profile) => profile.label.toLowerCase() === label.toLowerCase());
  const status = () => {
    const { enabled, profiles } = manager.get();
    return { shown: enabled && !manager.get().error, error: manager.get().error || undefined, current: enabled ? manager.current : undefined, profiles: profiles.map(({ label }) => label) };
  };
  tools.handle("get_activity", status);
  tools.handle<SetArguments>("set_activity", async ({ arguments: args }) => {
    const label = args.profile ?? "Agent";
    const profile = toProfile(args, byLabel(label), label);
    const problems = Object.entries(problemsOf(profile)).map(([field, problem]) => `${field}: ${problem}`);
    if (problems.length) throw new Error(problems.join(" "));
    await manager.saveProfile(profile, true);
    if (manager.get().error) throw new Error(manager.get().error);
    return status();
  });
  tools.handle<{ profile: string }>("use_profile", async ({ arguments: { profile } }) => {
    const found = byLabel(profile);
    if (!found) throw new Error(`There is no profile named ${profile}.`);
    await manager.save({ selected: found.id, enabled: true });
    return status();
  });
  tools.handle("clear_activity", async () => {
    await manager.save({ enabled: false });
    return status();
  });
}
