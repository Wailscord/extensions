import type { GuildNotificationSettings, GuildPrivacy } from "@wailscord/api";

const RECENT = 2 * 60_000;
const LEVELS: Record<string, 0 | 1 | 2 | 3> = { all: 0, mentions: 1, nothing: 2, default: 3 };

export function notifications(settings: Record<string, unknown>): GuildNotificationSettings {
  return {
    muted: settings.muted === true,
    message_notifications: LEVELS[String(settings.messages)] ?? 3,
    suppress_everyone: settings.suppress_everyone === true,
    suppress_roles: settings.suppress_roles === true,
    mute_scheduled_events: settings.mute_events === true,
    notify_highlights: settings.mute_highlights === true ? 1 : 0,
    mobile_push: settings.mobile_push !== false,
    hide_muted_channels: settings.hide_muted === true,
  };
}

export function privacy(settings: Record<string, unknown>): Partial<GuildPrivacy> {
  const chosen: Partial<GuildPrivacy> = {};
  for (const key of ["messages", "requests", "activity"] as const) {
    const value = settings[`allow_${key}`];
    if (value === "allow" || value === "deny") chosen[key] = value === "allow";
  }
  return chosen;
}

export function justJoined(joinedAt: string | undefined, now: number): boolean {
  const joined = Date.parse(joinedAt ?? "");
  return !Number.isNaN(joined) && now - joined < RECENT;
}
