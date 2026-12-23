import { defineExtension } from "@wailscord/api";
import { ScreenStreamIcon } from "@wailscord/api/icons";

export default defineExtension(({ data, discord, ui }) => {
  const stream = (userId: string) => {
    const state = data.getVoiceState(userId);
    if (!state?.self_stream || !state.channel_id) return;
    return state.guild_id ? `guild:${state.guild_id}:${state.channel_id}:${userId}` : `call:${state.channel_id}:${userId}`;
  };
  ui.addContextMenuItem("user", {
    id: "view-stream-preview",
    label: "View Stream Preview",
    icon: ScreenStreamIcon,
    visible: ({ user }) => stream(user.id) !== undefined,
    onSelect: async ({ user }) => {
      const key = stream(user.id);
      if (!key) return;
      try {
        const { url } = await discord.request<{ url: string }>("GET", `/streams/${key}/preview`, { query: { version: String(Date.now()) } });
        ui.openMedia([{ url, filename: `Stream of ${data.getDisplayName(user.id)}` }]);
      } catch {
        ui.toast("This stream has no preview", { kind: "error" });
      }
    },
  });
});
