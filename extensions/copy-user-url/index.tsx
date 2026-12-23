import { defineExtension } from "@wailscord/api";
import { LinkIcon } from "@wailscord/api/icons";

export default defineExtension(({ ui }) => {
  ui.addContextMenuItem("user", {
    id: "copy-user-url",
    label: "Copy User URL",
    icon: LinkIcon,
    onSelect: async ({ user }) => {
      await navigator.clipboard.writeText(`https://discord.com/users/${user.id}`);
      ui.toast("Copied", { kind: "success" });
    },
  });
});
