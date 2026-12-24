import { useEffect, useSyncExternalStore } from "react";
import { Tooltip, defineExtension, useData } from "@wailscord/api";
import { Tracker } from "./tracker";
import "./style.css";

function Ghost() {
  return <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden>
    <path fill="currentColor" d="M12 2a8 8 0 0 0-8 8v10.6c0 1 1.1 1.5 1.9.9l1.6-1.3 1.9 1.5c.4.3.9.3 1.2 0l1.4-1.1 1.4 1.1c.4.3.9.3 1.2 0l1.9-1.5 1.6 1.3c.8.6 1.9.1 1.9-.9V10a8 8 0 0 0-8-8Z" />
    <circle cx="9" cy="10.5" r="1.6" fill="var(--background-base-low)" /><circle cx="15" cy="10.5" r="1.6" fill="var(--background-base-low)" />
  </svg>;
}

export default defineExtension((ctx) => {
  const { settings, ui } = ctx;
  const tracker = new Tracker(ctx);

  ui.addSlot("dm.decorations", ({ channel }) => {
    useSyncExternalStore(tracker.subscribe, () => tracker.revision);
    settings.use();
    const unanswered = useData(() => tracker.isUnanswered(channel));
    useEffect(() => tracker.watch(channel));
    return unanswered ? <Tooltip text="You haven't answered"><span className="ghosted-ghost" role="img" aria-label="Unanswered"><Ghost /></span></Tooltip> : null;
  });

  const dismiss = (channelId: string) => void tracker.dismiss(channelId);
  ui.addContextMenuItem("channel", { id: "ghosted-dismiss", label: "Hide Ghost", visible: ({ channel }) => !channel.guild_id && tracker.isUnanswered(channel), onSelect: ({ channel }) => dismiss(channel.id) });
  ui.addContextMenuItem("user", {
    id: "ghosted-dismiss", label: "Hide Ghost",
    visible: ({ channelId }) => {
      const channel = channelId ? ctx.data.getChannel(channelId) : undefined;
      return channel !== undefined && !channel.guild_id && tracker.isUnanswered(channel);
    },
    onSelect: ({ channelId }) => { if (channelId) dismiss(channelId); },
  });
  tracker.start().catch((error: unknown) => console.error("[ghosted]", error));
  return () => tracker.stop();
});
