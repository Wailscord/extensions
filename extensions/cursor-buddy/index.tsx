import { defineExtension } from "@wailscord/api";
import { BuddyManager } from "./manager";
import { Page } from "./Page";
import { registerTools } from "./tools";
import "./style.css";

export default defineExtension(async (ctx) => {
  const manager = new BuddyManager(ctx);
  ctx.ui.addSettingsSection({ id: "cursor-buddy", label: "CursorBuddy", component: () => <Page manager={manager} ui={ctx.ui} /> });
  registerTools(ctx, manager);
  await manager.start();
  return () => manager.stop();
});
