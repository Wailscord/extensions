import { defineExtension } from "@wailscord/api";

export default defineExtension(({ hooks }) => {
  hooks.add("status.device", (device, { clients }) => device ?? (clients.mobile && clients.desktop !== "online" ? "mobile" : undefined));
});
