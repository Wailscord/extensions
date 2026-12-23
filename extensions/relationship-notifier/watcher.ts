import type { ExtensionContext } from "@wailscord/api";
import { describe, findRemovals, type Kind, type Removal, type Snapshot } from "./removals";

const FRIEND = 1, INCOMING = 3, GROUP = 3;
const OWN_FOR = 30_000;
const SETTLE = 1500;
const KEPT = 100;
const ASK_AFTER = 5 * 60_000;
const EVENTS = ["RELATIONSHIP_ADD", "RELATIONSHIP_REMOVE", "RELATIONSHIP_UPDATE", "GUILD_CREATE", "GUILD_DELETE", "GUILD_ROLE_DELETE", "GUILD_MEMBER_UPDATE", "CHANNEL_CREATE", "CHANNEL_DELETE"];

export interface Entry extends Removal {
  at: number;
}

export class Watcher {
  private login?: object;
  private account = "";
  private snapshot?: Snapshot;
  private log: Entry[] = [];
  private joined?: { servers: Set<string>; at: number };
  private readonly own = new Map<string, number>();
  private readonly listeners = new Set<() => void>();
  private timer?: ReturnType<typeof setTimeout>;
  private queue = Promise.resolve();

  constructor(private readonly ctx: ExtensionContext) {}

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };

  entries = () => this.log;

  start() {
    const { discord } = this.ctx;
    discord.onRequest(({ path }) => {
      for (const id of path.match(/\d{15,}/g) ?? []) this.own.set(id, Date.now());
    });
    for (const type of EVENTS) discord.on(type, () => this.schedule());
    discord.on("GUILD_DELETE", () => { this.joined = undefined; });
    const poll = setInterval(() => { if (this.ctx.data.getLogin() !== this.login) this.schedule(); }, 5000);
    this.schedule();
    return () => {
      clearInterval(poll);
      clearTimeout(this.timer);
    };
  }

  async clear() {
    await this.saveLog([]);
  }

  private schedule() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.queue = this.queue.then(() => this.check()).catch((error: unknown) => console.error("[relationship-notifier]", error));
    }, SETTLE);
  }

  private async check() {
    const { data, storage, settings } = this.ctx;
    const me = data.getCurrentUser(), login = data.getLogin();
    if (!me || !login) return;
    const returning = login !== this.login;
    if (returning) {
      this.snapshot = await storage.get<Snapshot>(`snapshot:${me.id}`);
      this.log = await storage.get<Entry[]>(`log:${me.id}`) ?? [];
      this.account = me.id;
      this.login = login;
      this.changed();
    }
    const before = this.snapshot, after = this.read(me.id);
    const related = new Set(data.getRelationships().map(({ id }) => id));
    let removals = before ? findRemovals(before, after, related, this.recentlyOwn()) : [];
    if (before && removals.some(({ kind }) => kind === "server")) {
      const joined = await this.joinedServers();
      for (const { kind, id } of removals) if (kind === "server" && joined.has(id) && before.servers[id]) after.servers[id] = before.servers[id];
      removals = removals.filter(({ kind, id }) => kind !== "server" || !joined.has(id));
    }
    if (data.getLogin() !== login) return;
    this.snapshot = after;
    await storage.set(`snapshot:${me.id}`, after);
    if (returning && settings.get().offline === false) return;
    await this.report(removals.filter(({ kind }) => settings.get()[kind] !== false));
  }

  private read(me: string): Snapshot {
    const { data } = this.ctx;
    const people = (type: number) => Object.fromEntries(data.getRelationships().filter((entry) => entry.type === type).map(({ id }) => [id, data.getUser(id)?.username ?? id]));
    return {
      friends: people(FRIEND),
      requests: people(INCOMING),
      groups: Object.fromEntries(data.getPrivateChannels().filter(({ type }) => type === GROUP).map(({ id }) => [id, data.getChannelName(id) ?? id])),
      servers: Object.fromEntries(data.getGuilds().map(({ id, name }) => [id, {
        name, roles: Object.fromEntries((data.getMember(id, me)?.roles ?? []).map((role) => [role, data.getRole(id, role)?.name ?? this.snapshot?.servers[id]?.roles[role] ?? role])),
      }])),
    };
  }

  private recentlyOwn() {
    const now = Date.now();
    for (const [id, at] of this.own) if (now - at > OWN_FOR) this.own.delete(id);
    return new Set(this.own.keys());
  }

  private async joinedServers() {
    if (this.joined && Date.now() - this.joined.at < ASK_AFTER) return this.joined.servers;
    const servers = await this.ctx.discord.request<{ id: string }[]>("GET", "/users/@me/guilds");
    this.joined = { servers: new Set(servers.map(({ id }) => id)), at: Date.now() };
    return this.joined.servers;
  }

  private async report(removals: Removal[]) {
    if (!removals.length) return;
    const at = Date.now();
    await this.saveLog([...removals.map((removal) => ({ ...removal, at })), ...this.log].slice(0, KEPT));
    for (const removal of removals) this.ctx.ui.notify({ title: TITLES[removal.kind], body: describe(removal) });
  }

  private async saveLog(log: Entry[]) {
    this.log = log;
    this.changed();
    await this.ctx.storage.set(`log:${this.account}`, log);
  }

  private changed() {
    for (const fn of this.listeners) fn();
  }
}

const TITLES: Record<Kind, string> = { friend: "Friend removed", request: "Request withdrawn", group: "Removed from group", server: "Removed from server", role: "Role removed" };
