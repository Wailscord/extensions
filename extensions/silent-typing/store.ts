import type { Channel, ExtensionContext } from "@wailscord/api";
import { openSaved } from "../../shared/saved";
import { standard, type Rules } from "./rules";

export interface RuleStore {
  get(): Rules;
  use(): Rules;
  change(edit: (rules: Rules) => Rules): void;
}

export async function openRules(ctx: ExtensionContext): Promise<RuleStore> {
  const rules = await openSaved(ctx, "rules", standard);
  return {
    ...rules,
    change: (edit) => void rules.set(edit(rules.get())).catch(() => ctx.ui.toast("Your typing rules were not saved.", { kind: "error" })),
  };
}

export function channelPath({ data }: ExtensionContext, channel: Channel | undefined): (string | null | undefined)[] {
  const parent = channel?.parent_id ? data.getChannel(channel.parent_id) : undefined;
  return [channel?.id, parent?.id, parent?.parent_id, channel?.guild_id];
}
