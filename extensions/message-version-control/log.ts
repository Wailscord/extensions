import type { Message } from "@wailscord/api";

export interface Version {
  content: string;
  at: string;
}

export interface Entry {
  message: Message;
  versions: Version[];
  deletedAt?: number;
  changedAt: number;
}

export interface Range {
  hasMoreBefore: boolean;
  hasMoreAfter: boolean;
}

const older = (a: string, b: string) => BigInt(a) < BigInt(b);

export class Log {
  private readonly entries = new Map<string, Entry>();

  constructor(private limit: number) {}

  setLimit(limit: number) {
    this.limit = limit;
    this.trim();
  }

  load(entries: Entry[]) {
    this.entries.clear();
    for (const entry of entries) this.entries.set(entry.message.id, entry);
    this.trim();
  }

  all = () => [...this.entries.values()].sort((a, b) => b.changedAt - a.changedAt);

  get = (id: string) => this.entries.get(id);

  edit(before: Message, after: string, now: number) {
    const entry = this.entries.get(before.id) ?? { versions: [] };
    this.put({ ...entry, message: { ...before, content: after }, versions: [...entry.versions, { content: before.content, at: before.edited_timestamp ?? before.timestamp }], changedAt: now });
  }

  remove(message: Message, now: number) {
    const versions = this.entries.get(message.id)?.versions ?? [];
    this.put({ message: { ...message, reactions: [], components: [], deleted: true }, versions, deletedAt: now, changedAt: now });
  }

  forget(id: string) {
    this.entries.delete(id);
  }

  clear() {
    this.entries.clear();
  }

  dropBefore(time: number) {
    for (const [id, { changedAt }] of this.entries) if (changedAt < time) this.entries.delete(id);
  }

  insertInto(shown: readonly Message[], channelId: string, { hasMoreBefore, hasMoreAfter }: Range): readonly Message[] {
    const first = shown[0]?.id, last = shown.at(-1)?.id;
    const known = new Set(shown.map(({ id }) => id));
    const missing: Message[] = [];
    for (const { message, deletedAt } of this.entries.values()) {
      if (deletedAt === undefined || message.channel_id !== channelId || known.has(message.id)) continue;
      if (hasMoreBefore && (!first || older(message.id, first)) || hasMoreAfter && (!last || older(last, message.id))) continue;
      missing.push(message);
    }
    return missing.length ? [...shown, ...missing].sort((a, b) => older(a.id, b.id) ? -1 : 1) : shown;
  }

  private put(entry: Entry) {
    this.entries.delete(entry.message.id);
    this.entries.set(entry.message.id, entry);
    this.trim();
  }

  private trim() {
    for (const id of this.entries.keys()) {
      if (this.entries.size <= this.limit) return;
      this.entries.delete(id);
    }
  }
}
