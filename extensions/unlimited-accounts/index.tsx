import { defineExtension } from "@wailscord/api";

export default defineExtension(({ hooks, settings }) => {
  hooks.add("accounts.limit", (limit) => {
    const { max } = settings.get();
    return typeof max === "number" && max > 0 ? Math.max(limit, max) : Infinity;
  });
});
