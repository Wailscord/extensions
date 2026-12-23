import { defineExtension, type ClientPart, type Quest } from "@wailscord/api";
import { arrange, matchesReward, stateOf } from "./quests";

const BADGES = new Set(["quest_completed"]);
const EVERY = 60 * 60_000;
const FIRST = 60_000;

export default defineExtension(({ data, discord, hooks, settings, storage, tools, ui }) => {
  const hidden: Partial<Record<ClientPart, string>> = { "quests.bar": "hide_bar", "quests.embeds": "hide_embeds", "dms.quests": "hide_tab" };
  hooks.add("ui.visible", (visible, { part }) => {
    const key = hidden[part], values = settings.get();
    return visible && (!key || values.hide_all !== true && values[key] !== true);
  });
  hooks.add("profile.badges", (badges) => {
    const { hide_all, hide_badge } = settings.get();
    return hide_all === true || hide_badge === true ? badges.filter(({ id }) => !BADGES.has(id)) : badges;
  });
  hooks.add("quests.list", (quests) => arrange(quests, settings.get(), Date.now()));

  const load = async () => (await discord.request<{ quests: Quest[] }>("GET", "/quests/@me")).quests;

  async function lookForNew() {
    const { notify, hide_all, reward } = settings.get();
    const me = data.getCurrentUser()?.id;
    if (notify !== true || hide_all === true || !me) return;
    const key = `seen:${me}`, seen = await storage.get<string[]>(key);
    const quests = await load();
    await storage.set(key, quests.map(({ id }) => id));
    if (!seen) return;
    for (const quest of quests) {
      if (seen.includes(quest.id) || stateOf(quest, Date.now()) !== "open" || !matchesReward(quest, reward)) continue;
      ui.notify({ title: "New quest", body: `${quest.config.messages.quest_name}: ${quest.config.rewards_config?.rewards[0]?.messages.name ?? "a reward"}`, path: `/quest-home?quest_id=${quest.id}` });
    }
  }

  tools.handle("list_quests", async () => arrange(await load(), { sort: "ending" }, Date.now()).map((quest) => ({
    id: quest.id, name: quest.config.messages.quest_name, game: quest.config.messages.game_title, state: stateOf(quest, Date.now()), ends_at: quest.config.expires_at,
    rewards: quest.config.rewards_config?.rewards.map(({ messages, orb_quantity }) => ({ name: messages.name, orbs: orb_quantity })),
  })));

  const look = () => { lookForNew().catch((error: unknown) => console.warn("[better-quests]", error)); };
  const first = setTimeout(look, FIRST), timer = setInterval(look, EVERY);
  return () => {
    clearTimeout(first);
    clearInterval(timer);
  };
});
