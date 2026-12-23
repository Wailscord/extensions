import { Avatar, defineExtension, useData } from "@wailscord/api";
import "./style.css";

const NAMED = 3;

export default defineExtension(({ data, hooks, openProfile, settings }) => {
  function Person({ id, guildId }: { id: string; guildId?: string }) {
    const { avatars, colors } = settings.use();
    const { name, avatar, color } = useData((client) => ({
      name: client.getDisplayName(id, guildId),
      avatar: client.getAvatarUrl(id, guildId),
      color: guildId ? client.getRoles(guildId).filter((role) => role.color && client.getMember(guildId, id)?.roles.includes(role.id)).sort((a, b) => b.position - a.position)[0]?.color : undefined,
    }));
    return <button type="button" className="better-typing-indicators-person" style={colors !== false && color ? { color: `#${color.toString(16).padStart(6, "0")}` } : undefined} onClick={() => openProfile(id, guildId)}>
      {avatars !== false && <Avatar size={16} src={avatar} />}{name}
    </button>;
  }

  function People({ ids, guildId }: { ids: readonly string[]; guildId?: string }) {
    const named = ids.length > NAMED + 1 ? ids.slice(0, NAMED) : ids, rest = ids.length - named.length;
    return <>{named.map((id, index) => <span key={id}>
      {index > 0 && (index === named.length - 1 && !rest ? " and " : ", ")}<Person id={id} guildId={guildId} />
    </span>)}{rest > 0 && ` and ${rest} others`}{ids.length === 1 ? " is typing..." : " are typing..."}</>;
  }

  hooks.add("typing.label", (label, { guildId, userIds }) => {
    const known = userIds.filter((id) => data.getUser(id));
    return known.length ? <People ids={known} guildId={guildId} /> : label;
  });
});
