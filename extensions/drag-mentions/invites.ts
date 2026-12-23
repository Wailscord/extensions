import type { Channel, DiscordError, ExtensionContext, Guild } from "@wailscord/api";

export interface Invite {
  code: string;
  expiresAt: number | null;
}

export interface GuildInvite {
  code: string;
  created_at?: string;
  expires_at?: string | null;
  max_age?: number;
  max_uses?: number;
  temporary?: boolean;
  revoked?: boolean;
}

const margin = 10 * 60_000;

export const isUsable = ({ expiresAt }: Invite, now = Date.now()) => expiresAt == null || expiresAt > now + margin;

export function toInvite({ code, created_at: created, expires_at: expires, max_age: age }: GuildInvite, now = Date.now()): Invite {
  if (expires) return { code, expiresAt: Date.parse(expires) };
  return { code, expiresAt: age ? (created ? Date.parse(created) : now) + age * 1000 : null };
}

export function pickReusable(invites: GuildInvite[], now = Date.now()): Invite | undefined {
  const open = invites.filter((invite) => !invite.max_uses && !invite.temporary && !invite.revoked).map((invite) => toInvite(invite, now)).filter((invite) => isUsable(invite, now));
  return open.toSorted((a, b) => (b.expiresAt ?? Infinity) - (a.expiresAt ?? Infinity))[0];
}

const inviteTypes = new Set([0, 2, 5, 13, 15, 16]);

export function inviteChannel(guild: Guild, channels: Channel[], currentId: string, canInvite: (channelId: string) => boolean): Channel | undefined {
  const possible = channels.filter(({ id, type }) => inviteTypes.has(type) && canInvite(id)).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  for (const id of [currentId, guild.system_channel_id, guild.rules_channel_id]) {
    const channel = possible.find((item) => item.id === id);
    if (channel) return channel;
  }
  return possible[0];
}

export async function inviteExists({ discord }: Pick<ExtensionContext, "discord">, code: string): Promise<boolean> {
  try {
    await discord.request("GET", `/invites/${encodeURIComponent(code)}`);
    return true;
  } catch (error) {
    if ((error as Partial<DiscordError>).status === 404) return false;
    throw error;
  }
}

export async function createInvite({ discord }: ExtensionContext, channelId: string, maxAge: number): Promise<Invite> {
  const invite = await discord.request<GuildInvite>("POST", `/channels/${channelId}/invites`, { body: { max_age: maxAge, max_uses: 0, temporary: false, unique: true } });
  return toInvite({ max_age: maxAge, ...invite });
}
