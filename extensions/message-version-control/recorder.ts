import type { ExtensionContext, Message } from "@wailscord/api";
import { Log, type Entry } from "./log";

const RECENT = 2000;
const SAVE_AFTER = 1000;
const DAY = 86_400_000;
const EPHEMERAL = 1 << 6;

const list = (text: unknown) => new Set(String(text ?? "").match(/\d{15,}/g));

export class Recorder {
  readonly log = new Log(500);
  revision = 0;
  private account = "";
  private readonly recent = new Map<string, Message>();
  private readonly listeners = new Set<() => void>();
  private saving?: ReturnType<typeof setTimeout>;

  constructor(private readonly ctx: ExtensionContext) {}

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };

  start() {
    const { discord, settings } = this.ctx;
    this.applySettings();
    settings.onChange(() => {
      this.applySettings();
      void this.save();
    });
    discord.onRequest(({ method, path }) => {
      const [, channel, id] = method === "PATCH" && /^\/channels\/(\d+)\/messages\/(\d+)$/.exec(path) || [];
      const message = channel && id && this.ctx.data.getMessage(channel, id);
      if (message) this.remember(message);
    });
    discord.on("MESSAGE_CREATE", ({ d }) => this.remember(d as Message), { early: true });
    discord.on("MESSAGE_UPDATE", ({ d }) => this.edited(d as Partial<Message> & Pick<Message, "id" | "channel_id">), { early: true });
    discord.on("MESSAGE_DELETE", ({ d }) => this.deleted(d as { channel_id: string; id: string }), { early: true });
    discord.on("MESSAGE_DELETE_BULK", ({ d }) => {
      const { channel_id, ids } = d as { channel_id: string; ids: string[] };
      for (const id of ids) this.deleted({ channel_id, id });
    }, { early: true });
    void this.open();
    const timer = setInterval(() => void this.open(), 3000);
    return () => {
      clearInterval(timer);
      clearTimeout(this.saving);
    };
  }

  forget(id: string) {
    this.log.forget(id);
    this.refresh();
    void this.save();
  }

  clear() {
    this.log.clear();
    this.refresh();
    void this.save();
  }

  private async open() {
    const account = this.ctx.data.getCurrentUser()?.id ?? "";
    if (account === this.account) return;
    this.account = account;
    this.recent.clear();
    const saved = account && this.ctx.settings.get().keep !== false ? await this.ctx.storage.get<Entry[]>(`log:${account}`) : undefined;
    if (this.account !== account) return;
    this.log.load(saved ?? []);
    this.expire();
    this.refresh();
  }

  private applySettings() {
    this.log.setLimit(Math.max(10, Number(this.ctx.settings.get().limit) || 500));
    this.refresh();
  }

  private expire() {
    const days = Number(this.ctx.settings.get().days) || 0;
    if (days > 0) this.log.dropBefore(Date.now() - days * DAY);
  }

  private wanted({ author, channel_id, flags = 0, state }: Message): boolean {
    const { bots, self, servers, muted, ignored } = this.ctx.settings.get();
    const guild = this.ctx.data.getChannel(channel_id)?.guild_id;
    const skip = list(ignored);
    if ((flags & EPHEMERAL) !== 0 || state || author.bot && bots === false || author.id === this.account && self === false) return false;
    if (guild && servers === false || muted === false && this.ctx.data.isMuted(channel_id)) return false;
    return ![author.id, channel_id, guild ?? ""].some((id) => skip.has(id));
  }

  private find(channelId: string, id: string) {
    return this.recent.get(id) ?? this.ctx.data.getMessage(channelId, id);
  }

  private remember(message: Message) {
    this.recent.set(message.id, message);
    if (this.recent.size <= RECENT) return;
    const [oldest] = this.recent.keys();
    if (oldest) this.recent.delete(oldest);
  }

  private edited(update: Partial<Message> & Pick<Message, "id" | "channel_id">) {
    const before = this.find(update.channel_id, update.id);
    if (!before) return;
    this.remember({ ...before, ...update });
    if (this.ctx.settings.get().edits === false || update.content === undefined || update.content === before.content || !update.edited_timestamp || !this.wanted(before)) return;
    this.log.edit(before, update.content, Date.now());
    this.changed();
  }

  private deleted({ channel_id, id }: { channel_id: string; id: string }) {
    const message = this.find(channel_id, id);
    this.recent.delete(id);
    if (!message || this.ctx.settings.get().deletions === false || !this.wanted(message)) return;
    this.log.remove(message, Date.now());
    this.changed();
  }

  private changed() {
    this.refresh();
    clearTimeout(this.saving);
    this.saving = setTimeout(() => void this.save(), SAVE_AFTER);
  }

  private refresh() {
    this.revision++;
    this.ctx.hooks.refresh();
    for (const fn of this.listeners) fn();
  }

  private async save() {
    clearTimeout(this.saving);
    if (!this.account) return;
    this.expire();
    const key = `log:${this.account}`;
    try {
      if (this.ctx.settings.get().keep === false) await this.ctx.storage.delete(key);
      else await this.ctx.storage.set(key, this.log.all().reverse());
    } catch {
      this.ctx.ui.toast("The message log could not be saved", { kind: "error" });
    }
  }
}
