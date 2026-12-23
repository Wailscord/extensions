import { defineExtension, type Guild } from "@wailscord/api";
import { justJoined, notifications, privacy } from "./preferences";

const SETTLE = 3000;

export default defineExtension(({ data, discord, guilds, settings, tools, ui }) => {
  const done = new Set<string>();

  async function apply(guildId: string) {
    const chosen = settings.get(), access = privacy(chosen);
    await guilds.updateSettings(guildId, notifications(chosen));
    if (Object.keys(access).length) await guilds.setPrivacy(guildId, access);
  }

  async function report(guildId: string) {
    try {
      await apply(guildId);
      ui.toast(`Your settings are applied to ${data.getGuild(guildId)?.name ?? "the server"}`, { kind: "success" });
    } catch (error) {
      ui.toast(error instanceof Error ? error.message : String(error), { kind: "error" });
    }
  }

  discord.on("GUILD_CREATE", ({ d }) => {
    const { id, joined_at } = d as Guild & { joined_at?: string };
    if (settings.get().automatic === false || done.has(id) || !justJoined(joined_at, Date.now())) return;
    done.add(id);
    setTimeout(() => void report(id), SETTLE);
  });
  ui.addContextMenuItem("guild", { id: "auto-server-settings", label: "Apply My Settings", onSelect: ({ guild }) => void report(guild.id) });
  tools.handle<{ guild_id: string }>("apply_settings", async ({ arguments: { guild_id } }) => {
    if (!data.getGuild(guild_id)) throw new Error("Unknown server");
    await apply(guild_id);
    return { applied: { ...notifications(settings.get()), privacy: privacy(settings.get()) } };
  });
});
