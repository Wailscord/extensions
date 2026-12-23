import type { ExtensionContext } from "@wailscord/api";

const LIFETIME = 6 * 3_600_000;

export class Links {
  private readonly known = new Map<string, { fresh: string | null; until: number }>();

  constructor(private readonly files: Pick<ExtensionContext["files"], "refreshUrls">) {}

  peek(url: string): string | null | undefined {
    const entry = this.known.get(url);
    return entry && entry.until > Date.now() ? entry.fresh : undefined;
  }

  async resolve(urls: readonly string[]): Promise<void> {
    const missing = urls.filter((url) => this.peek(url) === undefined);
    if (!missing.length) return;
    const fresh = await this.files.refreshUrls(missing);
    const until = Date.now() + LIFETIME;
    missing.forEach((url, index) => this.known.set(url, { fresh: fresh[index], until }));
  }

  async get(url: string): Promise<string> {
    await this.resolve([url]);
    const fresh = this.peek(url);
    if (!fresh) throw new Error("This file is no longer available.");
    return fresh;
  }
}
