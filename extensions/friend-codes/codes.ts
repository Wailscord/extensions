import type { ExtensionContext } from "@wailscord/api";

export interface FriendCode {
  code: string;
  expires_at: string | null;
  uses?: number;
  max_uses?: number;
}

export const link = ({ code }: FriendCode) => `https://discord.gg/${code}`;

export class FriendCodes {
  private codes?: FriendCode[];
  private readonly listeners = new Set<() => void>();

  constructor(private readonly ctx: ExtensionContext) {}

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };

  get = () => this.codes;

  async load(): Promise<FriendCode[]> {
    return this.set(await this.ctx.discord.request<FriendCode[]>("GET", "/users/@me/invites"));
  }

  async create(): Promise<FriendCode> {
    const code = await this.ctx.discord.request<FriendCode>("POST", "/users/@me/invites", { body: {} });
    this.set([...(this.codes ?? []).filter((old) => old.code !== code.code), code]);
    return code;
  }

  async revokeAll(): Promise<void> {
    await this.ctx.discord.request("DELETE", "/users/@me/invites");
    this.set([]);
  }

  private set(codes: FriendCode[]) {
    this.codes = codes;
    for (const fn of this.listeners) fn();
    return codes;
  }
}
