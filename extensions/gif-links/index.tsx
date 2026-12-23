import { defineExtension } from "@wailscord/api";

export default defineExtension(({ hooks }) => {
  hooks.add("gif.insert", (insert) => !insert);
});
