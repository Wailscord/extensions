import { useEffect, useState } from "react";
import { Avatar, EmptyState, SearchBar, Spinner, Text, defineExtension, useData } from "@wailscord/api";
import { implicitIds, type Affinity } from "./people";
import "./style.css";

export default defineExtension((ctx) => {
  const { data, discord, openProfile, settings, tools, ui } = ctx;
  let loading: Promise<Affinity[]> | undefined;
  const load = () => {
    loading ??= discord.request<{ user_affinities: Affinity[] }>("GET", "/users/@me/affinities/v2/users").then(({ user_affinities }) => user_affinities)
      .catch((error: unknown) => { loading = undefined; throw error; });
    return loading;
  };
  const list = (affinities: Affinity[]) => implicitIds(affinities, new Set(data.getRelationships().map(({ id }) => id)), settings.get().by_affinity !== false, (id) => data.getDisplayName(id));

  function Row({ id }: { id: string }) {
    const { name, tag, avatar, status } = useData((client) => ({
      name: client.getDisplayName(id), tag: client.getUser(id)?.username, avatar: client.getAvatarUrl(id), status: client.getPresence(id)?.status,
    }));
    return <li><button type="button" className="implicit-relationships-row" onClick={() => openProfile(id)}>
      <Avatar size={32} src={avatar} status={status === "online" || status === "idle" || status === "dnd" ? status : "offline"} />
      <span>
        <Text tag="span" variant="body-md/semibold" color="text-strong">{name || "Unknown user"}</Text>
        <Text tag="span" variant="body-sm/normal" color="text-muted">{tag ?? id}</Text>
      </span>
    </button></li>;
  }

  function Tab() {
    const [affinities, setAffinities] = useState<Affinity[]>();
    const [error, setError] = useState("");
    const [query, setQuery] = useState("");
    settings.use();
    useData((client) => client.getRelationships().length);
    useEffect(() => { load().then(setAffinities, (reason: unknown) => setError(reason instanceof Error ? reason.message : String(reason))); }, []);
    if (error) return <EmptyState title="Could not load the list">{error}</EmptyState>;
    if (!affinities) return <Spinner />;
    const text = query.toLowerCase();
    const ids = list(affinities).filter((id) => data.getDisplayName(id).toLowerCase().includes(text) || data.getUser(id)?.username.toLowerCase().includes(text));
    return <div className="implicit-relationships">
      <SearchBar query={query} onChange={setQuery} placeholder="Search" />
      <Text variant="body-sm/medium" color="text-subtle">Implicit: {ids.length}</Text>
      {ids.length === 0 ? <EmptyState title="Nobody here" /> : <ul>{ids.map((id) => <Row key={id} id={id} />)}</ul>}
    </div>;
  }

  ui.addFriendsTab({ id: "implicit", label: "Implicit", component: Tab });
  tools.handle("list_implicit", async () => list(await load()).map((id) => ({ id, name: data.getDisplayName(id) || undefined, username: data.getUser(id)?.username })));
});
