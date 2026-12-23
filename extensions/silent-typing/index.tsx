import { ComposerButton, defineExtension, type Channel, type ContextMenuItem, type ExtensionContext } from "@wailscord/api";
import { KeyboardIcon } from "@wailscord/api/icons";
import { RulesPage } from "./RulesPage";
import { isHidden, setPlace, togglePlace } from "./rules";
import { channelPath, openRules, type RuleStore } from "./store";
import "./style.css";

function TypingButton({ ctx, rules, channel }: { ctx: ExtensionContext; rules: RuleStore; channel: Channel }) {
  const { button } = ctx.settings.use();
  const hidden = isHidden(rules.use(), channelPath(ctx, channel));
  if (button === false) return null;
  return <ComposerButton label={hidden ? "Others don't see you typing here" : "Others see you typing here"} pressed={hidden}
    onClick={() => rules.change((current) => togglePlace(current, channelPath(ctx, channel)))}>
    <span className="silent-typing-icon" data-hidden={hidden}><KeyboardIcon size={20} color="currentColor" /></span>
  </ComposerButton>;
}

function menuItem<C>(rules: RuleStore, idOf: (target: C) => string, isHiddenHere: (target: C) => boolean): ContextMenuItem<C> {
  return {
    id: "silent-typing",
    label: (target) => isHiddenHere(target) ? "Show When I Type Here" : "Hide When I Type Here",
    icon: KeyboardIcon,
    onSelect: (target) => {
      const next = !isHiddenHere(target);
      rules.change((current) => setPlace(current, idOf(target), next));
    },
  };
}

export default defineExtension(async (ctx) => {
  const { data, hooks, ui } = ctx;
  const rules = await openRules(ctx);
  hooks.add("typing.send", (send, { channelId }) => send && !isHidden(rules.get(), channelPath(ctx, data.getChannel(channelId))));
  ui.addSlot("composer.buttons", ({ channel }) => <TypingButton ctx={ctx} rules={rules} channel={channel} />);
  ui.addSettingsSection({ id: "silent-typing", label: "SilentTyping", component: () => <RulesPage rules={rules} /> });
  ui.addContextMenuItem("channel", menuItem(rules, ({ channel }) => channel.id, ({ channel }) => isHidden(rules.get(), channelPath(ctx, channel))));
  ui.addContextMenuItem("guild", menuItem(rules, ({ guild }) => guild.id, ({ guild }) => isHidden(rules.get(), [guild.id])));
});
