import { useSyncExternalStore } from "react";
import { Button, EmptyState, Heading, Text, defineExtension, formatDate } from "@wailscord/api";
import { describe } from "./removals";
import { Watcher } from "./watcher";
import "./style.css";

export default defineExtension((ctx) => {
  const watcher = new Watcher(ctx);

  function Page() {
    const entries = useSyncExternalStore(watcher.subscribe, watcher.entries);
    return <>
      <Text color="text-subtle">Friends, groups, servers and roles you lost.</Text>
      {entries.length === 0 ? <EmptyState title="Nothing happened yet" /> : <>
        <div className="relationship-notifier-header">
          <Heading variant="heading-md/semibold">History</Heading>
          <Button size="small" variant="secondary" onClick={() => void watcher.clear()}>Clear</Button>
        </div>
        <ul className="relationship-notifier-list">{entries.map((entry) => <li key={`${entry.at}-${entry.kind}-${entry.id}`}>
          <Text variant="body-md/medium">{describe(entry)}</Text>
          <Text variant="body-sm/normal" color="text-muted">{formatDate(entry.at, "LLL")}</Text>
        </li>)}</ul>
      </>}
    </>;
  }

  ctx.ui.addSettingsSection({ id: "relationship-notifier", label: "RelationshipNotifier", group: "extensions", component: Page });
  ctx.tools.handle<{ guild_id?: string }>("list_removals", ({ arguments: { guild_id } }) => watcher.entries().filter(({ kind, serverId }) => guild_id ? serverId === guild_id : kind !== "role")
    .map((entry) => ({ kind: entry.kind, id: entry.id, name: entry.name, at: new Date(entry.at).toISOString(), text: describe(entry) })));
  return watcher.start();
});
