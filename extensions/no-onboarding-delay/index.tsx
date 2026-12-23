import { defineExtension } from "@wailscord/api";

export default defineExtension(({ hooks }) => {
  hooks.add("onboarding.introDuration", () => 0);
});
