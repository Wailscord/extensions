export type Kind = "friend" | "request" | "group" | "server" | "role";

export interface Server {
  name: string;
  roles: Record<string, string>;
}

export interface Snapshot {
  friends: Record<string, string>;
  requests: Record<string, string>;
  groups: Record<string, string>;
  servers: Record<string, Server>;
}

export interface Removal {
  kind: Kind;
  id: string;
  name: string;
  server?: string;
  serverId?: string;
}

const gone = (before: Record<string, string>, after: Record<string, unknown>) => Object.entries(before).filter(([id]) => !(id in after));

export function findRemovals(before: Snapshot, after: Snapshot, related: ReadonlySet<string>, own: ReadonlySet<string>): Removal[] {
  const removals: Removal[] = [
    ...gone(before.friends, after.friends).map(([id, name]) => ({ kind: "friend" as const, id, name })),
    ...gone(before.requests, after.requests).filter(([id]) => !related.has(id)).map(([id, name]) => ({ kind: "request" as const, id, name })),
    ...gone(before.groups, after.groups).map(([id, name]) => ({ kind: "group" as const, id, name })),
  ];
  for (const [id, server] of Object.entries(before.servers)) {
    const now = after.servers[id];
    if (!now) removals.push({ kind: "server", id, name: server.name });
    else if (!own.has(id)) removals.push(...gone(server.roles, now.roles).map(([role, name]) => ({ kind: "role" as const, id: role, name, server: now.name, serverId: id })));
  }
  return removals.filter(({ id }) => !own.has(id));
}

export function describe({ kind, name, server }: Removal): string {
  switch (kind) {
    case "friend": return `${name} is no longer your friend.`;
    case "request": return `The friend request from ${name} was withdrawn.`;
    case "group": return `You are no longer in the group ${name}.`;
    case "server": return `You are no longer in the server ${name}.`;
    case "role": return `You lost the role ${name} in ${server}.`;
  }
}
