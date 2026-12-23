import { useState, useSyncExternalStore } from "react";
import { Button, EmptyState, MessageText, Modal, SearchBar, TabBar, Text, formatDate, useData, type ExtensionContext } from "@wailscord/api";
import type { Entry } from "./log";
import type { Recorder } from "./recorder";

const SHOWN = 50;
type Tab = "deleted" | "edited";

function Row({ entry, recorder, ctx, close }: { entry: Entry; recorder: Recorder; ctx: ExtensionContext; close: () => void }) {
  const { message, versions, deletedAt, changedAt } = entry;
  const place = useData((data) => {
    const guild = data.getChannel(message.channel_id)?.guild_id;
    return { guildId: guild, name: [guild && data.getGuild(guild)?.name, data.getChannelName(message.channel_id)].filter(Boolean).join(" / ") || "Unknown channel" };
  });
  const jump = () => { close(); ctx.openChannel({ guildId: place.guildId, channelId: message.channel_id, messageId: message.id }); };
  return <li className="message-version-control-row">
    <div className="message-version-control-head">
      <Text variant="body-md/semibold" color="text-strong">{ctx.data.getDisplayName(message.author.id, place.guildId) || message.author.username}</Text>
      <Text variant="body-sm/normal" color="text-muted">{place.name}, {formatDate(changedAt, "LLL")}</Text>
    </div>
    {versions.map(({ content, at }, index) => <Text key={index} className="message-version-control-old"><s><MessageText text={content} channelId={message.channel_id} /></s> <small>{formatDate(at, "LT")}</small></Text>)}
    <Text className={deletedAt ? "message-version-control-deleted" : undefined}><MessageText text={message.content} channelId={message.channel_id} /></Text>
    {message.attachments.length > 0 && <Text variant="body-sm/normal" color="text-muted">{message.attachments.map(({ filename }) => filename).join(", ")}</Text>}
    <div className="message-version-control-actions">
      <Button size="small" variant="secondary" onClick={jump}>Jump</Button>
      <Button size="small" variant="secondary" onClick={() => void navigator.clipboard.writeText([...versions.map(({ content }) => content), message.content].join("\n\n"))}>Copy Text</Button>
      <Button size="small" variant="critical-secondary" onClick={() => recorder.forget(message.id)}>Remove</Button>
    </div>
  </li>;
}

export function Viewer({ recorder, ctx, channelId, onClose }: { recorder: Recorder; ctx: ExtensionContext; channelId?: string; onClose: () => void }) {
  useSyncExternalStore(recorder.subscribe, () => recorder.revision);
  const [tab, setTab] = useState<Tab>("deleted");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(SHOWN);
  const text = query.trim().toLowerCase();
  const entries = recorder.log.all().filter(({ message, versions, deletedAt }) => (tab === "deleted" ? deletedAt !== undefined : versions.length > 0)
    && (!channelId || message.channel_id === channelId)
    && (!text || [message.content, message.author.username, ...versions.map(({ content }) => content)].some((value) => value.toLowerCase().includes(text))));
  return <Modal title="Message Log" size="large" onClose={onClose} footer={<Button variant="critical-secondary" disabled={!recorder.log.all().length} onClick={() => recorder.clear()}>Clear Log</Button>}>
    <div className="message-version-control-viewer">
      <TabBar items={[{ id: "deleted", label: "Deleted" }, { id: "edited", label: "Edited" }]} selected={tab} onSelect={(id: string) => setTab(id as Tab)} />
      <SearchBar query={query} onChange={setQuery} placeholder="Search messages and names" />
      {entries.length === 0 ? <EmptyState title="Nothing here" /> : <ul>{entries.slice(0, shown).map((entry) => <Row key={entry.message.id} entry={entry} recorder={recorder} ctx={ctx} close={onClose} />)}</ul>}
      {entries.length > shown && <Button variant="secondary" onClick={() => setShown(shown + SHOWN)}>Show More</Button>}
    </div>
  </Modal>;
}
