import { Heading, defineExtension, useData } from "@wailscord/api";
import { rolePermissions, type Subject } from "./resolve";
import { channelSubjects, guildSubjects, memberSubjects } from "./subjects";
import { Summary, Viewer } from "./Viewer";
import "./style.css";

interface Query {
  guild_id: string;
  channel_id?: string;
  member?: [string, string];
  role?: [string, string];
}

const list = ({ entries }: Subject) => ({ allowed: entries.filter(({ allowed }) => allowed).map(({ name, source }) => ({ name, source })), denied: entries.filter(({ allowed }) => !allowed).map(({ name }) => name) });

export default defineExtension(({ data, settings, tools, ui }) => {
  const open = (title: string, guildId: string, subjects: Subject[]) => ui.openModal((close) => <Viewer title={title} guildId={guildId} subjects={subjects} onClose={close} />);
  function openMember(guildId: string, userId: string, channelId?: string) {
    const guild = data.getGuild(guildId), channel = channelId ? data.getChannel(channelId) : undefined;
    if (!guild) return;
    const place = channel?.guild_id === guildId ? ` in #${data.getChannelName(channel.id)}` : "";
    open(`Permissions of ${data.getDisplayName(userId, guildId)}${place}`, guildId, memberSubjects(data, guild, userId, place ? channel : undefined));
  }

  ui.addContextMenuItem("user", { id: "permissions-viewer", label: "Permissions", visible: ({ guildId, user }) => !!guildId && !!data.getMember(guildId, user.id),
    onSelect: ({ guildId, user, channelId }) => { if (guildId) openMember(guildId, user.id, channelId); } });
  ui.addContextMenuItem("channel", { id: "permissions-viewer", label: "Permissions", visible: ({ channel }) => !!channel.guild_id,
    onSelect: ({ channel }) => open(`Permissions of ${data.getChannelName(channel.id)}`, channel.guild_id ?? "", channelSubjects(data, channel)) });
  ui.addContextMenuItem("guild", { id: "permissions-viewer", label: "Permissions", onSelect: ({ guild }) => open(`Roles of ${guild.name}`, guild.id, guildSubjects(data, guild.id)) });
  ui.addContextMenuItem("role", { id: "permissions-viewer", label: "Permissions",
    onSelect: ({ role, guildId }) => open(`Permissions of ${role.name}`, guildId, [{ id: role.id, kind: "role", entries: rolePermissions(role) }]) });

  ui.addSlot("user.profile.sections", ({ user, guildId }) => {
    const shown = settings.use().profile !== false;
    const entries = useData(() => {
      const guild = guildId ? data.getGuild(guildId) : undefined;
      return shown && guild && data.getMember(guild.id, user.id) ? JSON.stringify(memberSubjects(data, guild, user.id)[0]?.entries) : "";
    });
    if (!entries || !guildId) return null;
    return <section><Heading variant="heading-sm/semibold">Permissions</Heading><Summary entries={JSON.parse(entries)} onOpen={() => openMember(guildId, user.id)} /></section>;
  });

  tools.handle<Query>("view_permissions", ({ arguments: { guild_id, channel_id, member: person, role } }) => {
    if ([person, role].some((ids) => ids && ids[0] !== guild_id)) throw new Error("The member or role isn't in this server");
    const user_id = person?.[1], role_id = role?.[1];
    const guild = data.getGuild(guild_id), channel = channel_id ? data.getChannel(channel_id) : undefined;
    if (!guild) throw new Error("Unknown server");
    if (channel_id && channel?.guild_id !== guild_id) throw new Error("The channel isn't in this server");
    if (user_id) {
      if (!data.getMember(guild_id, user_id)) throw new Error("The client doesn't know this member. Open their profile or a channel they wrote in first");
      const [member, ...roles] = memberSubjects(data, guild, user_id, channel);
      return { user_id, owner: guild.owner_id === user_id, roles: roles.map(({ id }) => ({ id, name: data.getRole(guild_id, id)?.name })), ...(member && list(member)) };
    }
    const subjects = channel ? channelSubjects(data, channel) : guildSubjects(data, guild_id);
    return subjects.filter(({ id }) => !role_id || id === role_id).map((subject) => ({ id: subject.id, kind: subject.kind, name: subject.kind === "role" ? data.getRole(guild_id, subject.id)?.name : data.getDisplayName(subject.id, guild_id), ...list(subject) }));
  });
});
