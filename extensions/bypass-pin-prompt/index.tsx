import { defineExtension } from "@wailscord/api";

export default defineExtension(({ hooks, settings }) => {
  hooks.add("message.confirmPin", (ask, { pinned }) => ask && pinned && settings.get().unpin === false);
});
