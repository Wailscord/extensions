import { Avatar, Text, Tooltip, defineExtension, useData } from "@wailscord/api";
import "./style.css";

const SHOWN = 12;

export default defineExtension(({ data, openProfile, tools, ui, voice }) => {
  function Viewer({ id, guildId }: { id: string; guildId?: string }) {
    const { name, avatar } = useData((client) => ({ name: client.getDisplayName(id, guildId), avatar: client.getAvatarUrl(id, guildId) }));
    return <Tooltip text={name}>
      <button type="button" aria-label={name} onClick={() => openProfile(id, guildId)}><Avatar size={24} src={avatar} /></button>
    </Tooltip>;
  }

  ui.addSlot("voice.stream", ({ channel, viewerIds }) => {
    const guildId = channel.guild_id ?? undefined;
    const hidden = viewerIds.slice(SHOWN);
    return <div className="whos-watching">
      <Text variant="body-xs/semibold" color="text-muted">
        {viewerIds.length === 0 ? "Nobody is watching" : viewerIds.length === 1 ? "1 person is watching" : `${viewerIds.length} people are watching`}
      </Text>
      {viewerIds.length > 0 && <div className="whos-watching-list">
        {viewerIds.slice(0, SHOWN).map((id) => <Viewer key={id} id={id} guildId={guildId} />)}
        {hidden.length > 0 && <Tooltip text={hidden.map((id) => data.getDisplayName(id, guildId)).join(", ")}>
          <span className="whos-watching-more">+{hidden.length}</span>
        </Tooltip>}
      </div>}
    </div>;
  });

  tools.handle("list_viewers", () => {
    const viewers = voice.getStreamViewers();
    if (!viewers) return { streaming: false, viewers: [] };
    return { streaming: true, viewers: viewers.map((id) => ({ id, name: data.getDisplayName(id) })) };
  });
});
