import { ConfirmModal, defineExtension } from "@wailscord/api";
import { PresenceManager } from "./manager";
import { Page } from "./Page";
import { registerTools } from "./tools";
import "./style.css";

export default defineExtension(async (ctx) => {
  const manager = new PresenceManager(ctx);
  const confirmRemoval = (id: string, label: string) => ctx.ui.openModal((close) => (
    <ConfirmModal title={`Delete ${label}?`} confirmText="Delete" variant="danger" onClose={close} onConfirm={async () => {
      await manager.removeProfile(id);
      close();
    }} />
  ));
  ctx.ui.addSettingsSection({ id: "custom-rpc", label: "CustomRPC", component: () => <Page manager={manager} onRemove={confirmRemoval} /> });
  registerTools(ctx, manager);
  ctx.discord.on("READY", () => { manager.start().catch((error: unknown) => console.error("[custom-rpc]", error)); });
  await manager.start();
});
