import { defineExtension } from "@wailscord/api";
import { CopyIcon } from "@wailscord/api/icons";
import { Dialog } from "./Dialog";
import { duplicate } from "./duplicate";
import "./style.css";

const CATEGORY = 4;
const MANAGE_CHANNELS = 1n << 4n;

export default defineExtension((ctx) => {
  ctx.ui.addContextMenuItem("channel", {
    id: "duplicate-category",
    label: "Duplicate With Channels",
    icon: CopyIcon,
    visible: ({ channel }) => channel.type === CATEGORY && ctx.data.hasPermission(MANAGE_CHANNELS, channel.id),
    onSelect: ({ channel }) => ctx.ui.openModal((close) => <Dialog ctx={ctx} category={channel} onClose={close} />),
  });
  ctx.tools.handle<{ category_id: string; name?: string; permissions?: boolean }>("duplicate_category", ({ arguments: { category_id, name, permissions = true } }) => {
    const category = ctx.data.getChannel(category_id);
    if (!category) throw new Error("Unknown category");
    return duplicate(ctx, category, { name: name ?? category.name ?? "category", permissions, channels: false });
  });
});
