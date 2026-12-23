import { defineExtension } from "@wailscord/api";

export default defineExtension(({ hooks }) => {
  hooks.add("call.showCamera", () => false);
});
