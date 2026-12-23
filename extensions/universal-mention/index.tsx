import { defineExtension, type DiscordData, type User } from "@wailscord/api";
import { matchPeople } from "./match";

const shown = 10;
const friend = 1;

function contacts(data: DiscordData): User[] {
  const ids = new Set(data.getRelationships().filter(({ type }) => type === friend).map(({ id }) => id));
  for (const { recipient_ids: recipients, recipients: users } of data.getPrivateChannels()) {
    for (const id of recipients ?? users?.map((user) => user.id) ?? []) ids.add(id);
  }
  return [...ids].map((id) => data.getUser(id)).filter((user) => user != null);
}

export default defineExtension(({ data, hooks, settings }) => {
  hooks.add("mention.suggestions", (found, { query }) => {
    const { users, globals, roles } = found;
    const room = shown - users.length - globals.length - roles.length;
    if (room <= 0 || !query) return found;
    const people = (settings.get().people === "contacts" ? contacts(data) : data.getUsers()).filter(({ discriminator }) => discriminator !== "0000");
    const added = matchPeople(people, query, new Set(users.map(({ user }) => user.id)), room);
    return added.length ? { ...found, users: [...users, ...added.map((user) => ({ user, nick: data.getDisplayName(user.id) }))] } : found;
  });
});
