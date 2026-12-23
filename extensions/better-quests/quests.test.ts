import { expect, test } from "vitest";
import type { Quest } from "@wailscord/api";
import { arrange, stateOf } from "./quests";

const now = Date.parse("2026-12-24");
const quest = (id: string, change: Partial<Quest["user_status"]> | null = null, ends = "2027-01-01", type = 4): Quest => ({
  id, config: { starts_at: "2026-12-01", expires_at: ends, messages: { quest_name: id, game_title: "", game_publisher: "" }, rewards_config: { rewards: [{ type, messages: { name: "Orbs" } }] } }, user_status: change,
});
const list = [quest("claimed", { claimed_at: "2026-12-02" }), quest("late"), quest("soon", null, "2026-12-25"), quest("over", null, "2026-12-01"), quest("started", { enrolled_at: "2026-12-03" }), quest("done", { completed_at: "2026-12-03" }, "2026-12-01")];
const ids = (settings: Record<string, unknown>) => arrange(list, settings, now).map(({ id }) => id);

test("what needs an action comes first, then what ends soon", () => {
  expect(ids({ sort: "ending" })).toEqual(["done", "started", "soon", "late", "claimed"]);
  expect(ids({ sort: "discord", hide_expired: false })).toEqual(list.map(({ id }) => id));
});

test("filters never hide a quest the user started", () => {
  expect(ids({ sort: "ending", hide_claimed: true, reward: "collectible" })).toEqual(["done", "started"]);
});

test("a finished quest can be claimed after its end", () => {
  expect(stateOf(quest("x", { completed_at: "2026-12-03" }, "2026-12-01"), now)).toBe("claimable");
});
