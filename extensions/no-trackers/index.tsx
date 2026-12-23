import { defineExtension, type ExtensionContext } from "@wailscord/api";
import { changeOutsideCode } from "../../shared/code";
import bundled from "./rules.json";
import { cleanLinks, compactRules, makeCleaner, type Rules } from "./rules";

const source = "https://raw.githubusercontent.com/ClearURLs/Rules/master/data.min.json";
const day = 86_400_000;

interface Update {
  checkedAt: number;
  rules?: Rules;
}

async function update({ fetch, storage }: ExtensionContext, use: (rules: Rules) => void) {
  const last = await storage.get<Update>("update");
  if (last && Date.now() - last.checkedAt < day) return;
  await storage.set("update", { ...last, checkedAt: Date.now() });
  const answer = await fetch(source);
  if (!answer.ok) throw new Error(`The rule list answered with status ${answer.status}`);
  const rules = compactRules(await answer.json());
  await storage.set("update", { checkedAt: Date.now(), rules });
  use(rules);
}

export default defineExtension(async (ctx) => {
  const { hooks, settings, storage } = ctx;
  let rules = (await storage.get<Update>("update"))?.rules ?? bundled as Rules;
  let clean = makeCleaner(rules, settings.get().referrals !== true);
  const use = (next: Rules) => {
    rules = next;
    clean = makeCleaner(rules, settings.get().referrals !== true);
  };
  const refresh = () => {
    if (settings.get().update === false) return;
    update(ctx, use).catch((error: unknown) => console.warn("[no-trackers] update failed", error));
  };
  settings.onChange(() => {
    use(rules);
    refresh();
  });
  hooks.add("message.content", (text) => text.includes("://") ? changeOutsideCode(text, (part) => cleanLinks(part, clean)) : text);
  refresh();
  const timer = setInterval(refresh, day);
  return () => clearInterval(timer);
});
