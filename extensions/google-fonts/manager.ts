import type { ExtensionContext } from "@wailscord/api";
import { parseMetadata, searchFonts, stack, stylesheet, type Font } from "./fonts";

export interface Choice {
  font?: Font;
  code: boolean;
}

export class FontManager {
  private choice: Choice = { code: false };
  private list?: Promise<Font[]>;
  private readonly listeners = new Set<() => void>();
  private readonly link = document.createElement("link");
  private readonly style = document.createElement("style");

  constructor(private readonly ctx: ExtensionContext) {
    this.link.rel = "stylesheet";
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };

  get = () => this.choice;

  async start() {
    this.choice = await this.ctx.storage.get<Choice>("choice") ?? this.choice;
    this.apply();
  }

  async save(change: Partial<Choice>) {
    this.choice = { ...this.choice, ...change };
    this.apply();
    await this.ctx.storage.set("choice", this.choice);
  }

  fonts(): Promise<Font[]> {
    this.list ??= this.ctx.fetch("https://fonts.google.com/metadata/fonts").then(async (answer) => {
      if (!answer.ok) throw new Error(`Google Fonts answered with status ${answer.status}.`);
      return parseMetadata(await answer.text());
    }).catch((error: unknown) => {
      this.list = undefined;
      throw error;
    });
    return this.list;
  }

  async search(query: string, limit: number) {
    return searchFonts(await this.fonts(), query, limit);
  }

  stop() {
    this.link.remove();
    this.style.remove();
  }

  private apply() {
    const { font, code } = this.choice;
    for (const fn of this.listeners) fn();
    if (!font) return this.stop();
    this.link.href = stylesheet(font);
    const names = ["--font-primary", "--font-headline", "--font-nitro", ...code ? ["--font-code"] : []];
    this.style.textContent = `:root { ${names.map((name) => `${name}: ${stack(font)} !important;`).join(" ")} }`;
    document.head.append(this.link, this.style);
  }
}
