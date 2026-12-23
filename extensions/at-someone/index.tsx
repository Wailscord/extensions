import { defineExtension, type DiscordData } from "@wailscord/api";
import { drawFrom, mentionsSomeone, replaceSomeone } from "./pick";

const suggestion = { text: "@someone", description: "Mention a random person who can see this channel" };
const blocked = 2;

function candidates(data: DiscordData, channelId: string) {
  const me = data.getCurrentUser()?.id;
  const hidden = new Set(data.getRelationships().filter(({ type }) => type === blocked).map(({ id }) => id));
  return data.getChannelMembers(channelId).filter(({ id, bot }) => !bot && id !== me && !hidden.has(id));
}

export default defineExtension(({ data, hooks, tools, ui }) => {
  hooks.add("mention.suggestions", (found, { query, editing }) => {
    if (editing || !"someone".startsWith(query.toLowerCase())) return found;
    return { ...found, globals: [...found.globals, suggestion] };
  });
  hooks.add("message.content", (text, { channelId, messageId }) => {
    if (messageId || !channelId || !mentionsSomeone(text)) return text;
    const people = candidates(data, channelId);
    if (!people.length) ui.toast("There is nobody else to mention here.");
    return replaceSomeone(text, drawFrom(people.map(({ id }) => id)));
  });
  tools.handle<{ channel_id: string }>("random_member", ({ arguments: { channel_id: channelId } }) => {
    const person = drawFrom(candidates(data, channelId))();
    if (!person) throw new Error("The client knows no other people in this channel.");
    return { id: person.id, username: person.username, name: data.getDisplayName(person.id, data.getChannel(channelId)?.guild_id) };
  });
});
