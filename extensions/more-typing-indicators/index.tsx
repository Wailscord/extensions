import type { ReactNode } from "react";
import { Avatar, Tooltip, defineExtension, useData, type Channel, type DiscordData } from "@wailscord/api";
import { Dots } from "./Dots";
import { typingText } from "./names";
import "./style.css";

const BLOCKED = 2;

export default defineExtension(({ data, hooks, settings, ui }) => {
  const others = (channelId: string) => {
    const me = data.getCurrentUser()?.id;
    const hidden = data.getRelationships().filter(({ type, user_ignored }) => type === BLOCKED || user_ignored).map(({ id }) => id);
    return data.getTypingUsers(channelId).filter((id) => id !== me && !hidden.includes(id));
  };

  function Indicator({ channel }: { channel: Channel }): ReactNode {
    const { muted, current, style } = settings.use();
    const ids = useData((client: DiscordData) => {
      if (!client.getTypingUsers(channel.id).length) return "";
      if (muted !== true && client.isMuted(channel.id) || current === false && client.getSelectedChannelId() === channel.id) return "";
      return others(channel.id).join(",");
    });
    if (!ids) return null;
    const people = ids.split(",");
    return <Tooltip text={typingText(people.map((id) => data.getDisplayName(id, channel.guild_id)))}>
      <span className="more-typing-indicators-channel" role="img" aria-label="Someone is typing">
        {style !== "dots" && people.slice(0, 2).map((id) => <Avatar key={id} size={16} src={data.getAvatarUrl(id, channel.guild_id)} />)}
        {style !== "avatars" && <Dots />}
      </span>
    </Tooltip>;
  }

  function Home({ children }: { children: ReactNode }) {
    const typing = useData((client) => client.getPrivateChannels().some(({ id }) => client.getTypingUsers(id).length > 0 && others(id).length > 0));
    return typing ? <Dots size={28} /> : children;
  }

  ui.addSlot("channel.decorations", ({ channel }) => settings.use().channels !== false && <Indicator channel={channel} />);
  ui.addSlot("dm.decorations", ({ channel }) => settings.use().dms !== false && <Indicator channel={channel} />);
  hooks.add("guilds.homeIcon", (icon) => settings.get().home === false ? icon : <Home>{icon}</Home>);
});
