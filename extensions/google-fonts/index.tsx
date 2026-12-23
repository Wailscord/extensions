import { defineExtension } from "@wailscord/api";
import { FontManager } from "./manager";
import { Page } from "./Page";
import "./style.css";

export default defineExtension(async (ctx) => {
  const manager = new FontManager(ctx);
  ctx.ui.addSettingsSection({ id: "google-fonts", label: "GoogleFonts", component: () => <Page manager={manager} /> });
  ctx.tools.handle<{ query: string }>("search_fonts", async ({ arguments: { query } }) => (await manager.search(query, 20)).map(({ family, category }) => ({ family, category })));
  ctx.tools.handle("get_font", () => ({ font: manager.get().font?.family ?? null, code: manager.get().code }));
  ctx.tools.handle<{ family: string; code?: boolean }>("set_font", async ({ arguments: { family, code } }) => {
    const wanted = family.trim().toLowerCase();
    const font = (await manager.fonts()).find((known) => known.family.toLowerCase() === wanted);
    if (!font) throw new Error(`Google Fonts has no font named ${family}. Use search_fonts.`);
    await manager.save({ font, code: code ?? manager.get().code });
    return { font: font.family };
  });
  ctx.tools.handle("reset_font", async () => {
    await manager.save({ font: undefined });
    return { font: null };
  });
  await manager.start();
  return () => manager.stop();
});
