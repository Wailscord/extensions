import type { Quest } from "@wailscord/api";

const ORBS = 4, COLLECTIBLE = 3;

export type State = "claimable" | "started" | "open" | "claimed" | "expired";

export function stateOf({ config, user_status: status }: Quest, now: number): State {
  if (status?.claimed_at) return "claimed";
  if (status?.completed_at) return "claimable";
  if (Date.parse(config.expires_at) <= now) return "expired";
  return status?.enrolled_at ? "started" : "open";
}

export function matchesReward({ config }: Quest, reward: unknown): boolean {
  const types = config.rewards_config?.rewards.map(({ type }) => type) ?? [];
  if (reward === "orbs") return types.includes(ORBS);
  if (reward === "collectible") return types.includes(COLLECTIBLE);
  return true;
}

const ORDER: State[] = ["claimable", "started", "open", "claimed", "expired"];

export function arrange(quests: Quest[], { sort, hide_claimed, hide_expired, reward }: Record<string, unknown>, now: number): Quest[] {
  const shown = quests.filter((quest) => {
    const state = stateOf(quest, now);
    if (state === "claimable" || state === "started") return true;
    return !(state === "claimed" && hide_claimed === true) && !(state === "expired" && hide_expired !== false) && matchesReward(quest, reward);
  });
  if (sort === "discord") return shown;
  const time = ({ config }: Quest) => sort === "newest" ? -Date.parse(config.starts_at) : Date.parse(config.expires_at);
  return shown.sort((a, b) => ORDER.indexOf(stateOf(a, now)) - ORDER.indexOf(stateOf(b, now)) || time(a) - time(b));
}
