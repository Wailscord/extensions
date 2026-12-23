import { defineExtension } from "@wailscord/api";
import { FriendCodes, link, type FriendCode } from "./codes";
import { Panel } from "./Panel";
import "./style.css";

export default defineExtension((ctx) => {
  const codes = new FriendCodes(ctx);
  const describe = (code: FriendCode) => ({ link: link(code), expires_at: code.expires_at, uses: code.uses ?? 0, max_uses: code.max_uses });
  ctx.ui.addSlot("friends.add", () => <Panel codes={codes} ui={ctx.ui} />);
  ctx.tools.handle("list_codes", async () => (await codes.load()).map(describe));
  ctx.tools.handle("create_code", async () => describe(await codes.create()));
  ctx.tools.handle("revoke_codes", async () => {
    await codes.revokeAll();
    return { revoked: true };
  });
});
