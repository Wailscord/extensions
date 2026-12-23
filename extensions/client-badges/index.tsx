import { useSyncExternalStore } from "react";
import { Tooltip, defineExtension } from "@wailscord/api";
import { hiddenMods, isShared, parseBadges, type Badges } from "./badges";
import "./style.css";

const ADDRESS = "https://badges.equicord.org/users";
const EVERY = 6 * 3_600_000;

export default defineExtension((ctx) => {
  let badges: Badges = new Map();
  const listeners = new Set<() => void>();
  const subscribe = (fn: () => void) => {
    listeners.add(fn);
    return () => { listeners.delete(fn); };
  };

  async function load() {
    const answer = await ctx.fetch(ADDRESS);
    if (!answer.ok) throw new Error(`The badge list answered with status ${answer.status}`);
    badges = parseBadges(await answer.json());
    for (const fn of listeners) fn();
  }
  const refresh = () => { load().catch((error: unknown) => console.warn("[client-badges]", error)); };

  ctx.ui.addSlot("user.badges", ({ user }) => {
    const all = useSyncExternalStore(subscribe, () => badges);
    const { hidden, personal } = ctx.settings.use();
    const mods = hiddenMods(hidden);
    return all.get(user.id)?.filter(({ mod, badge }) => !mods.has(mod.toLowerCase()) && (personal !== false || isShared(badge))).map(({ tooltip, badge }, index) => (
      <Tooltip key={index} text={tooltip}><img className="client-badges-badge" src={badge} alt={tooltip} loading="lazy" /></Tooltip>
    ));
  });

  refresh();
  const timer = setInterval(refresh, EVERY);
  return () => clearInterval(timer);
});
