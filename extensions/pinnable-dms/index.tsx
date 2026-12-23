import { defineExtension, type ContextMenuItem, type DMSection } from "@wailscord/api";
import { NameDialog, Page } from "./Page";
import { addCategory, categoryOf, move, pin, unpin } from "./pins";
import { Pins } from "./store";
import "./style.css";

export default defineExtension((ctx) => {
  const { data, hooks, tools, ui } = ctx;
  const pins = new Pins(ctx);
  const fail = (error: unknown) => ui.toast(error instanceof Error ? error.message : String(error), { kind: "error" });
  const ask = (title: string, initial: string, onSave: (name: string) => void) => ui.openModal((close) => <NameDialog title={title} initial={initial} onSave={onSave} onClose={close} />);

  hooks.add("dms.sections", (sections) => {
    const open = new Set(sections.flatMap(({ channelIds }) => channelIds));
    const pinned = pins.get().map(({ id, name, channels }): DMSection => ({ id, label: name, channelIds: channels.filter((channel) => open.has(channel)) }));
    const taken = new Set(pinned.flatMap(({ channelIds }) => channelIds));
    return taken.size ? [...pinned, ...sections.map((section) => ({ ...section, channelIds: section.channelIds.filter((id) => !taken.has(id)) }))] : sections;
  });

  function addMenu<T extends "user" | "channel">(target: T, channelOf: (context: never) => string | undefined) {
    type Context = Parameters<NonNullable<Parameters<typeof ui.addContextMenuItem<T>>[1]["visible"]>>[0];
    const id = (context: Context) => {
      const channel = data.getChannel(channelOf(context as never) ?? "");
      return channel && !channel.guild_id ? channel.id : undefined;
    };
    const item = (key: string, label: string, visible: (channelId: string) => boolean, run: (channelId: string) => void): ContextMenuItem<Context> => ({
      id: `pinnable-dms-${key}`, label,
      visible: (context) => { const channel = id(context); return channel !== undefined && visible(channel); },
      onSelect: (context) => { const channel = id(context); if (channel) run(channel); },
    });
    const pinned = (channel: string) => categoryOf(pins.get(), channel) !== undefined;
    const at = (channel: string) => { const list = categoryOf(pins.get(), channel)?.channels ?? []; return { index: list.indexOf(channel), last: list.length - 1 }; };
    ui.addContextMenuItem(target, item("pin", "Pin DM", (channel) => !pinned(channel), (channel) => pins.save(pin(pins.get(), channel)).catch(fail)));
    ui.addContextMenuItem(target, item("unpin", "Unpin DM", pinned, (channel) => pins.save(unpin(pins.get(), channel)).catch(fail)));
    ui.addContextMenuItem(target, item("up", "Move Pin Up", (channel) => at(channel).index > 0, (channel) => pins.save(move(pins.get(), channel, -1)).catch(fail)));
    ui.addContextMenuItem(target, item("down", "Move Pin Down", (channel) => pinned(channel) && at(channel).index < at(channel).last, (channel) => pins.save(move(pins.get(), channel, 1)).catch(fail)));
    ui.addContextMenuItem(target, item("category", "Pin to Category", () => true, (channel) => ui.openModal((close) => <Chooser channel={channel} close={close} />)));
  }

  function Chooser({ channel, close }: { channel: string; close: () => void }) {
    return <NameDialog title="Pin to Category" initial={categoryOf(pins.get(), channel)?.name ?? ""} onClose={close} onSave={(name) => {
      const wanted = name.trim().toLowerCase();
      const known = pins.get().some((category) => category.name.toLowerCase() === wanted) ? pins.get() : addCategory(pins.get(), name);
      pins.save(pin(known, channel, known.find((category) => category.name.toLowerCase() === wanted)?.id)).catch(fail);
    }} />;
  }

  addMenu("user", ({ channelId }: { channelId?: string }) => channelId);
  addMenu("channel", ({ channel }: { channel: { id: string } }) => channel.id);
  ui.addSettingsSection({ id: "pinnable-dms", label: "PinnableDMs", group: "extensions", component: () => <Page pins={pins} ask={ask} /> });

  tools.handle("list_pins", () => pins.get().map(({ name, channels }) => ({ category: name, conversations: channels.length })));
  tools.handle<{ channel_id: string; category?: string }>("pin_dm", async ({ arguments: { channel_id, category } }) => {
    if (!data.getChannel(channel_id) || data.getChannel(channel_id)?.guild_id) throw new Error("This is not a DM or group");
    const named = (name: string) => pins.get().find((entry) => entry.name.toLowerCase() === name.toLowerCase());
    const categories = category && !named(category) ? addCategory(pins.get(), category) : pins.get();
    await pins.save(pin(categories, channel_id, category ? categories.find(({ name }) => name.toLowerCase() === category.toLowerCase())?.id : undefined));
    return { pinned: true };
  });
  tools.handle<{ channel_id: string }>("unpin_dm", async ({ arguments: { channel_id } }) => {
    await pins.save(unpin(pins.get(), channel_id));
    return { pinned: false };
  });

  const load = () => { pins.load().catch(fail); };
  load();
  const timer = setInterval(load, 3000);
  return () => clearInterval(timer);
});
