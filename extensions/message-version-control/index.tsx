import { useSyncExternalStore } from "react";
import { Button, MessageText, Text, defineExtension, formatDate } from "@wailscord/api";
import type { Entry } from "./log";
import { Recorder } from "./recorder";
import { Viewer } from "./Viewer";
import "./style.css";

interface ChannelQuery {
  channel_id: string;
  message_id?: string;
  limit?: number;
}

export default defineExtension((ctx) => {
  const { data, hooks, settings, tools, ui } = ctx;
  const recorder = new Recorder(ctx);
  const { log } = recorder;
  const useEntry = (id: string) => {
    useSyncExternalStore(recorder.subscribe, () => recorder.revision);
    return log.get(id);
  };
  const open = (channelId?: string) => ui.openModal((close) => <Viewer recorder={recorder} ctx={ctx} channelId={channelId} onClose={close} />);

  hooks.add("messages.list", (messages, { channelId, ...range }) => settings.get().inline === false ? messages : log.insertInto(messages, channelId, range));

  ui.addSlot("message.above", ({ message }) => {
    const versions = useEntry(message.id)?.versions ?? [];
    if (settings.use().inline === false || !versions.length) return null;
    return <div className="message-version-control-above">{versions.map(({ content, at }, index) => (
      <Text key={index} className="message-version-control-old"><s><MessageText text={content} channelId={message.channel_id} /></s> <small>{formatDate(at, "LT")}</small></Text>
    ))}</div>;
  });

  ui.addSlot("message.accessories", ({ message }) => {
    const entry = useEntry(message.id);
    if (!message.deleted || !entry?.deletedAt) return null;
    return <Text variant="body-sm/normal" color="text-muted" className="message-version-control-note">
      Deleted {formatDate(entry.deletedAt, "LT")} <button type="button" onClick={() => recorder.forget(message.id)}>Remove</button>
    </Text>;
  });

  ui.addContextMenuItem("channel", { id: "message-log", label: "Message Log", visible: ({ channel }) => channel.type !== 4, onSelect: ({ channel }) => open(channel.id) });
  ui.addContextMenuItem("message", { id: "forget-versions", label: "Forget Earlier Versions", visible: ({ message }) => !!log.get(message.id)?.versions.length, onSelect: ({ message }) => recorder.forget(message.id) });
  ui.addSettingsSection({ id: "message-version-control", label: "Message Log", group: "extensions", component: () => (
    <><Text color="text-subtle">Deleted and edited messages Wailscord received while it was open.</Text><Button className="message-version-control-open" onClick={() => open()}>Open Message Log</Button></>
  ) });

  const describe = ({ message, versions, deletedAt }: Entry) => ({
    id: message.id, author: { id: message.author.id, username: message.author.username }, content: message.content, sent_at: message.timestamp,
    deleted_at: deletedAt && new Date(deletedAt).toISOString(), earlier_versions: versions, attachments: message.attachments.map(({ filename, url }) => ({ filename, url })),
  });
  const inChannel = ({ arguments: { channel_id }, targets }: { arguments: ChannelQuery; targets?: { historyDenied?: boolean }[] }) => {
    if (targets?.some(({ historyDenied }) => historyDenied) || !data.canReadHistory(channel_id)) throw new Error("The history of this channel can't be read");
    return log.all().filter(({ message }) => message.channel_id === channel_id);
  };
  tools.handle<ChannelQuery>("list_deleted", (call) => inChannel(call).filter(({ deletedAt }) => deletedAt).slice(0, call.arguments.limit ?? 50).map(describe));
  tools.handle<ChannelQuery>("list_edited", (call) => inChannel(call).filter(({ versions }) => versions.length).slice(0, call.arguments.limit ?? 50).map(describe));
  return recorder.start();
});
