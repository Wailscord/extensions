import type { Channel, DiscordData, Guild, Role } from "@wailscord/api";
import { memberPermissions, overwritePermissions, rolePermissions, type Subject } from "./resolve";

export function rolesOf(data: DiscordData, guildId: string, userId?: string): Role[] {
  const member = userId ? data.getMember(guildId, userId) : undefined;
  return data.getRoles(guildId).filter(({ id }) => !userId || id === guildId || member?.roles.includes(id)).sort((a, b) => b.position - a.position);
}

export function overwritesOf(data: DiscordData, channel: Channel) {
  const inherits = channel.type >= 10 && channel.type <= 12 && channel.parent_id;
  return (inherits ? data.getChannel(inherits) : channel)?.permission_overwrites ?? [];
}

export function guildSubjects(data: DiscordData, guildId: string): Subject[] {
  return rolesOf(data, guildId).map((role) => ({ id: role.id, kind: "role", entries: rolePermissions(role) }));
}

export function channelSubjects(data: DiscordData, channel: Channel): Subject[] {
  const guildId = channel.guild_id ?? "";
  return overwritesOf(data, channel).map((overwrite): Subject => {
    const role = Number(overwrite.type) === 0;
    const name = role ? data.getRole(guildId, overwrite.id)?.name : data.getDisplayName(overwrite.id, guildId);
    return { id: overwrite.id, kind: role ? "role" : "user", entries: overwritePermissions(overwrite, name || overwrite.id) };
  }).sort((a, b) => Number(a.kind === "user") - Number(b.kind === "user") || (data.getRole(guildId, b.id)?.position ?? 0) - (data.getRole(guildId, a.id)?.position ?? 0));
}

export function memberSubjects(data: DiscordData, guild: Guild, userId: string, channel?: Channel): Subject[] {
  return [
    { id: userId, kind: guild.owner_id === userId ? "owner" : "user", entries: memberPermissions(guild, rolesOf(data, guild.id, userId), userId, channel && overwritesOf(data, channel)) },
    ...rolesOf(data, guild.id, userId).map((role): Subject => ({ id: role.id, kind: "role", entries: rolePermissions(role) })),
  ];
}
