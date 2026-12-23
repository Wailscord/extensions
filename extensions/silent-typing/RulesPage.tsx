import { useState } from "react";
import { Button, EmptyState, Field, FormSection, Select, Switch, Text, useData, useFieldIds, type DiscordData } from "@wailscord/api";
import { XSmallIcon } from "@wailscord/api/icons";
import { setPlace } from "./rules";
import type { RuleStore } from "./store";

const messages = "messages", everything = "everything";
const visibility = [{ value: "hide", label: "Hidden" }, { value: "show", label: "Visible" }];

function placeName(data: DiscordData, id: string): { name: string; server?: string } {
  const guild = data.getGuild(id);
  if (guild) return { name: guild.name };
  const channel = data.getChannel(id);
  if (!channel) return { name: "Unavailable channel" };
  return { name: data.getChannelName(id) ?? "", server: channel.guild_id ? data.getGuild(channel.guild_id)?.name : "Direct message" };
}

function Place({ id, hidden, rules }: { id: string; hidden: boolean; rules: RuleStore }) {
  const { name, server } = useData((data) => placeName(data, id));
  return <li className="silent-typing-place">
    <div className="silent-typing-name">
      <Text variant="body-md/medium" lineClamp={1}>{name}</Text>
      {server && <Text variant="body-xs/normal" color="text-muted" lineClamp={1}>{server}</Text>}
    </div>
    <Select aria-label={`Typing in ${name}`} options={visibility} value={hidden ? "hide" : "show"}
      onChange={(value) => rules.change((current) => setPlace(current, id, value === "hide"))} />
    <Button size="small" variant="icon-only" icon={XSmallIcon} aria-label={`Remove ${name}`} onClick={() => rules.change((current) => setPlace(current, id, undefined))} />
  </li>;
}

function AddPlace({ rules }: { rules: RuleStore }) {
  const [group, setGroup] = useState<string>();
  const [channel, setChannel] = useState(everything);
  const groups = useData((data) => data.getGuilds()).map(({ id, name }) => ({ value: id, label: name }));
  const channels = useData((data) => {
    if (!group) return [];
    const list = group === messages ? data.getPrivateChannels() : data.getGuildChannels(group).filter(({ id, type }) => type !== 4 && data.canViewChannel(id));
    return list.map(({ id }) => id);
  });
  const names = useData((data) => channels.map((id) => data.getChannelName(id) ?? ""));
  const options = channels.map((id, index) => ({ value: id, label: names[index] }));
  const id = channel !== everything ? channel : group !== messages ? group : undefined;
  function add() {
    if (!id) return;
    rules.change((current) => setPlace(current, id, !current.hide));
    setChannel(everything);
  }
  return <div className="silent-typing-add">
    <Select fullWidth aria-label="Server" placeholder="Choose a server" options={[{ value: messages, label: "Direct Messages" }, ...groups]} value={group}
      onChange={(value) => { setGroup(value); setChannel(everything); }} />
    <Select fullWidth disabled={!group} aria-label="Channel" placeholder="Choose a conversation" value={group === messages && channel === everything ? undefined : channel}
      options={group === messages ? options : [{ value: everything, label: "All channels" }, ...options]} onChange={setChannel} />
    <Button disabled={!id} onClick={add}>Add</Button>
  </div>;
}

export function RulesPage({ rules }: { rules: RuleStore }) {
  const { hide, places } = rules.use();
  const ids = useFieldIds();
  const entries = Object.entries(places);
  return <div className="silent-typing-page">
    <Field ids={ids} layout="horizontal" label="Hide that I am typing" description="Applies everywhere, except in the places below.">
      <Switch id={ids.controlId} aria-labelledby={ids.labelId} aria-describedby={ids.descriptionId} checked={hide}
        onChange={(next) => rules.change((current) => ({ ...current, hide: next }))} />
    </Field>
    <FormSection title="Exceptions">
      <AddPlace rules={rules} />
      {entries.length
        ? <ul className="silent-typing-places">{entries.map(([id, hidden]) => <Place key={id} id={id} hidden={hidden} rules={rules} />)}</ul>
        : <EmptyState>No exceptions yet</EmptyState>}
    </FormSection>
  </div>;
}
