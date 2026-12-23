import { defineExtension } from "@wailscord/api";

export default defineExtension(({ hooks, settings }) => {
  hooks.add("link.confirm", (ask) => ask && settings.get().links === false);
  hooks.add("download.confirm", (ask) => ask && settings.get().files === false);
});
