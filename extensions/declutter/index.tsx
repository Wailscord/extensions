import { defineExtension } from "@wailscord/api";

export default defineExtension(({ hooks, settings }) => {
  hooks.add("ui.visible", (visible, { part }) => visible && settings.get()[part.replace(".", "_")] !== true);
});
