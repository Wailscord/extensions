import { timestampFromId, type Channel, type ExtensionContext, type Message } from "@wailscord/api";
import { readDuration } from "./duration";
import { isUnanswered, nextChange, type Conversation, type Rules } from "./unanswered";

const GROUP = 3;
const LOADED = 20;
const PAUSE = 1500;
const LONGEST_TIMER = 2 ** 31 - 1;

type Last = NonNullable<Conversation["lastMessage"]>;
type Emoji = { id?: string | null; name?: string | null };

interface ReactionEvent {
  channel_id: string;
  message_id: string;
  user_id?: string;
  burst?: boolean;
  emoji?: Emoji;
}

const reactionKey = ({ id, name }: Emoji, burst: boolean) => `${id ?? name}:${burst}`;

function ownReactions({ reactions = [] }: Message): Set<string> {
  const own = new Set<string>();
  for (const { emoji, me, me_burst } of reactions) {
    if (me) own.add(reactionKey(emoji, false));
    if (me_burst) own.add(reactionKey(emoji, true));
  }
  return own;
}

export class Tracker {
  private readonly last = new Map<string, Last>();
  private readonly reactions = new Map<string, Set<string>>();
  private dismissed: Record<string, string> = {};
  private readonly listeners = new Set<() => void>();
  private stopped = false;
  revision = 0;

  constructor(private readonly ctx: ExtensionContext) {}

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };

  async start() {
    this.dismissed = await this.ctx.storage.get<Record<string, string>>("dismissed") ?? {};
    this.ctx.discord.on("MESSAGE_CREATE", ({ d }) => {
      const message = d as Message & { guild_id?: string };
      if (!message.guild_id) this.note(message);
    });
    this.ctx.discord.on("MESSAGE_DELETE", ({ d }) => {
      const { channel_id, id } = d as { channel_id: string; id: string };
      if (this.last.get(channel_id)?.id !== id) return;
      this.last.delete(channel_id);
      this.changed();
    });
    this.ctx.discord.on("MESSAGE_REACTION_ADD", ({ d }) => this.react(d as ReactionEvent, (own, key) => own.add(key)));
    this.ctx.discord.on("MESSAGE_REACTION_REMOVE", ({ d }) => this.react(d as ReactionEvent, (own, key) => own.delete(key)));
    this.ctx.discord.on("MESSAGE_REACTION_REMOVE_ALL", ({ d }) => this.editReactions(d as ReactionEvent, (own) => own.clear()));
    this.ctx.discord.on("MESSAGE_REACTION_REMOVE_EMOJI", ({ d }) => {
      const event = d as ReactionEvent;
      this.editReactions(event, (own) => {
        for (const burst of [false, true]) own.delete(reactionKey(event.emoji ?? {}, burst));
      });
    });
    await this.loadRecent();
  }

  stop() {
    this.stopped = true;
  }

  isUnanswered(channel: Channel): boolean {
    return isUnanswered(...this.conversation(channel));
  }

  watch(channel: Channel): () => void {
    const wait = nextChange(...this.conversation(channel));
    if (wait === undefined) return () => {};
    const timer = setTimeout(() => this.changed(), Math.min(wait, LONGEST_TIMER));
    return () => clearTimeout(timer);
  }

  private conversation(channel: Channel): [Conversation, Rules] {
    const { groups, bots, showAfter, hours } = this.ctx.settings.get();
    const me = this.ctx.data.getCurrentUser()?.id ?? "";
    const known = this.last.get(channel.id), loaded = this.ctx.data.getMessages(channel.id).at(-1);
    const lastMessage = loaded && (!known || BigInt(loaded.id) >= BigInt(known.id)) ? this.shorten(loaded) : known;
    return [{ id: channel.id, group: channel.type === GROUP, lastMessage }, {
      me, now: Date.now(), groups: groups !== false, bots: bots === true, showAfter: readDuration(showAfter), hideAfter: readDuration(hours), dismissed: this.dismissed,
    }];
  }

  async dismiss(channelId: string) {
    const id = this.ctx.data.getMessages(channelId).at(-1)?.id ?? this.last.get(channelId)?.id;
    if (!id) return;
    this.dismissed = { ...this.dismissed, [channelId]: id };
    this.changed();
    await this.ctx.storage.set("dismissed", this.dismissed);
  }

  private shorten(message: Message): Last {
    const { id, author } = message;
    return { id, authorId: author.id, bot: author.bot === true, at: timestampFromId(id), reacted: ownReactions(message).size > 0 };
  }

  private note(message: Message) {
    this.last.set(message.channel_id, this.shorten(message));
    this.reactions.set(message.channel_id, ownReactions(message));
    this.changed();
  }

  private react(event: ReactionEvent, edit: (own: Set<string>, key: string) => void) {
    if (event.user_id !== this.ctx.data.getCurrentUser()?.id) return;
    this.editReactions(event, (own) => edit(own, reactionKey(event.emoji ?? {}, event.burst === true)));
  }

  private editReactions({ channel_id, message_id }: ReactionEvent, edit: (own: Set<string>) => void) {
    const last = this.last.get(channel_id), own = this.reactions.get(channel_id);
    if (!own || last?.id !== message_id) return;
    edit(own);
    this.last.set(channel_id, { ...last, reacted: own.size > 0 });
    this.changed();
  }

  private changed() {
    this.revision++;
    for (const fn of this.listeners) fn();
  }

  private async loadRecent() {
    const recent = this.ctx.data.getPrivateChannels().filter(({ id, last_message_id }) => last_message_id && this.ctx.data.canReadHistory(id) && !this.ctx.data.getMessages(id).length)
      .sort((a, b) => Number(BigInt(b.last_message_id ?? 0) - BigInt(a.last_message_id ?? 0))).slice(0, LOADED);
    for (const { id } of recent) {
      if (this.stopped) return;
      const [message] = await this.ctx.discord.request<Message[]>("GET", `/channels/${id}/messages`, { query: { limit: "1" } }).catch(() => []);
      if (message) this.note(message);
      await new Promise((resolve) => { setTimeout(resolve, PAUSE); });
    }
  }
}
