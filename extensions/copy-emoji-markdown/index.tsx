import { defineExtension } from "@wailscord/api";
import { CopyIcon } from "@wailscord/api/icons";
import { emojiMarkdown } from "./markdown";

export default defineExtension(({ data, settings, ui }) => {
  ui.addContextMenuItem("emoji", {
    id: "copy-emoji-markdown",
    label: "Copy Markdown",
    icon: CopyIcon,
    onSelect: async ({ emoji }) => {
      const known = emoji.id ? undefined : data.getEmoji(emoji.name ?? "");
      const standardName = known?.type === "unicode" && settings.get().names === true ? known.names[0] : undefined;
      await navigator.clipboard.writeText(emojiMarkdown(emoji, standardName));
      ui.toast("Copied", { kind: "success" });
    },
  });
});
