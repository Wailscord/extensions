import { defineExtension, useData } from "@wailscord/api";
import { badgesOf } from "./badges";
import "./style.css";

export default defineExtension(({ settings, ui }) => {
  ui.addSlot("channel.decorations", ({ channel }) => {
    const rules = useData((data) => channel.guild_id ? data.getGuild(channel.guild_id)?.rules_channel_id : undefined);
    const badges = badgesOf(channel, rules, settings.use());
    return badges.length > 0 && <span className="channel-badges" aria-hidden>{badges.map(({ kind, label }) => (
      <span key={kind} className={`channel-badges-badge channel-badges-${kind}`}>{label}</span>
    ))}</span>;
  });
});
