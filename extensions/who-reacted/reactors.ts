import type { Emoji } from "@wailscord/api";

const MAX_ENTRIES = 500;

export interface Reactors {
  users: readonly string[];
  total: number;
}

interface ReactionEvent {
  message_id: string;
  user_id: string;
  emoji: Emoji;
  burst?: boolean;
  type?: number;
}

export const reactionKey = (messageId: string, { id, name }: Emoji, burst: boolean) => `${messageId}:${id ?? name}:${burst}`;

export class ReactorCache {
  private readonly entries = new Map<string, Reactors>();
  private readonly listeners = new Set<() => void>();

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };

  get = (key: string) => this.entries.get(key);

  set(key: string, users: string[], total: number) {
    this.entries.delete(key);
    this.entries.set(key, { users, total });
    for (const oldest of this.entries.keys()) {
      if (this.entries.size <= MAX_ENTRIES) break;
      this.entries.delete(oldest);
    }
    this.changed();
  }

  apply(type: string, event: ReactionEvent, me: string | undefined) {
    const { message_id, user_id, emoji } = event;
    if (type === "MESSAGE_REACTION_REMOVE_ALL") return this.drop(`${message_id}:`);
    if (type === "MESSAGE_REACTION_REMOVE_EMOJI") return this.drop(`${message_id}:${emoji.id ?? emoji.name}:`);
    const key = reactionKey(message_id, emoji, event.burst ?? event.type === 1);
    const entry = this.entries.get(key);
    if (!entry || user_id === me) return;
    const rest = entry.users.filter((id) => id !== user_id);
    if (type === "MESSAGE_REACTION_ADD") this.entries.set(key, { users: [...rest, user_id], total: entry.total + 1 });
    else this.entries.set(key, { users: rest, total: entry.total - 1 });
    this.changed();
  }

  clear() {
    this.entries.clear();
    this.changed();
  }

  private drop(prefix: string) {
    for (const key of this.entries.keys()) if (key.startsWith(prefix)) this.entries.delete(key);
    this.changed();
  }

  private changed() {
    for (const fn of this.listeners) fn();
  }
}
