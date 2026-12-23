import type { Channel, Guild, Role } from "@wailscord/api";
import { PERMISSIONS } from "./names";

const ADMINISTRATOR = 1n << 3n;
const ROLE = 0;

export interface Entry {
  name: string;
  allowed: boolean;
  source: string;
}

export interface Subject {
  id: string;
  kind: "role" | "user" | "owner";
  entries: Entry[];
}

type Overwrite = NonNullable<Channel["permission_overwrites"]>[number];
type Decision = Omit<Entry, "name">;

const has = (value: string, bit: bigint) => (BigInt(value) & bit) !== 0n;
const isRole = ({ type }: Overwrite) => Number(type) === ROLE;

export function rolePermissions(role: Role): Entry[] {
  return PERMISSIONS.map(({ bit, name }) => ({ name, allowed: has(role.permissions, bit), source: role.name }));
}

export function overwritePermissions({ allow, deny }: Overwrite, source: string): Entry[] {
  return PERMISSIONS.flatMap(({ bit, name }) => has(allow, bit) ? { name, allowed: true, source } : has(deny, bit) ? { name, allowed: false, source } : []);
}

function decideInChannel(bit: bigint, base: Decision, guildId: string, roles: Role[], userId: string, overwrites: Overwrite[]): Decision {
  let decision = base;
  const apply = (overwrite: Overwrite | undefined, source: string) => {
    if (!overwrite) return;
    if (has(overwrite.deny, bit)) decision = { allowed: false, source };
    if (has(overwrite.allow, bit)) decision = { allowed: true, source };
  };
  apply(overwrites.find((entry) => isRole(entry) && entry.id === guildId), "@everyone in this channel");
  const own = roles.flatMap((role) => {
    const overwrite = role.id === guildId ? undefined : overwrites.find((entry) => isRole(entry) && entry.id === role.id);
    return overwrite ? { overwrite, source: `${role.name} in this channel` } : [];
  });
  const denied = own.find(({ overwrite }) => has(overwrite.deny, bit)), allowed = own.find(({ overwrite }) => has(overwrite.allow, bit));
  if (denied) decision = { allowed: false, source: denied.source };
  if (allowed) decision = { allowed: true, source: allowed.source };
  apply(overwrites.find((entry) => !isRole(entry) && entry.id === userId), "This member in this channel");
  return decision;
}

export function memberPermissions(guild: Pick<Guild, "id" | "owner_id">, roles: Role[], userId: string, overwrites: Overwrite[] = []): Entry[] {
  const owner = guild.owner_id === userId;
  const administrator = roles.find((role) => has(role.permissions, ADMINISTRATOR));
  return PERMISSIONS.map(({ bit, name }) => {
    if (owner) return { name, allowed: true, source: "Server owner" };
    if (administrator) return { name, allowed: true, source: administrator.name };
    const giver = roles.find((role) => has(role.permissions, bit));
    const base = { allowed: giver !== undefined, source: giver?.name ?? "No role" };
    return { name, ...decideInChannel(bit, base, guild.id, roles, userId, overwrites) };
  });
}
