import type { ExtensionContext } from "@wailscord/api";
import type { Category } from "./pins";

const NONE: Category[] = [];

export class Pins {
  private categories = NONE;
  private account = "";
  private readonly listeners = new Set<() => void>();

  constructor(private readonly ctx: ExtensionContext) {}

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };

  get = () => this.categories;

  async load() {
    const id = this.ctx.data.getCurrentUser()?.id ?? "";
    if (id === this.account) return;
    this.account = id;
    const saved = id ? await this.ctx.storage.get<Category[]>(`pins:${id}`) : undefined;
    if (this.account === id) this.show(saved ?? NONE);
  }

  async save(categories: Category[]) {
    if (!this.account) throw new Error("Nobody is signed in");
    this.show(categories);
    await this.ctx.storage.set(`pins:${this.account}`, categories);
  }

  private show(categories: Category[]) {
    this.categories = categories;
    this.ctx.hooks.refresh();
    for (const fn of this.listeners) fn();
  }
}
