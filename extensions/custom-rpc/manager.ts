import type { ExtensionContext } from "@wailscord/api";
import { buildActivity, newProfile, problemsOf, type Profile, type ResolveImages } from "./profile";

export interface State {
  enabled: boolean;
  selected: string;
  profiles: Profile[];
}

interface View extends State {
  error: string;
}

const EMPTY: State = { enabled: false, selected: "", profiles: [] };

export class PresenceManager {
  private state: View = { ...EMPTY, error: "" };
  private account = "";
  private readonly listeners = new Set<() => void>();
  private revision = 0;
  private images = new Map<string, string>();

  constructor(private readonly ctx: ExtensionContext) {}

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };

  get = () => this.state;

  get current(): Profile | undefined {
    return this.state.profiles.find(({ id }) => id === this.state.selected);
  }

  async start() {
    const account = this.ctx.data.getCurrentUser()?.id ?? "";
    if (!account || account === this.account) return;
    this.account = account;
    this.state = { ...await this.ctx.storage.get<State>(`state:${account}`) ?? EMPTY, error: "" };
    this.changed();
    await this.publish();
  }

  async save(change: Partial<State>) {
    if (!this.account) throw new Error("Nobody is signed in");
    this.state = { ...this.state, ...change };
    this.changed();
    const { enabled, selected, profiles } = this.state;
    await this.ctx.storage.set(`state:${this.account}`, { enabled, selected, profiles });
    await this.publish();
  }

  async saveProfile(profile: Profile, select = false) {
    const known = this.state.profiles.some(({ id }) => id === profile.id);
    const profiles = known ? this.state.profiles.map((old) => old.id === profile.id ? profile : old) : [...this.state.profiles, profile];
    await this.save(select ? { profiles, selected: profile.id, enabled: true } : { profiles });
  }

  async addProfile() {
    const profile = newProfile(`Profile ${this.state.profiles.length + 1}`);
    await this.save({ profiles: [...this.state.profiles, profile], selected: profile.id });
  }

  async removeProfile(id: string) {
    const profiles = this.state.profiles.filter((profile) => profile.id !== id);
    await this.save(this.state.selected === id ? { profiles, selected: profiles.at(0)?.id ?? "", enabled: false } : { profiles });
  }

  private changed() {
    for (const fn of this.listeners) fn();
  }

  private readonly resolve: ResolveImages = async (applicationId, wanted) => {
    const key = (image: string) => `${applicationId}/${image}`;
    const missing = wanted.filter((image) => !this.images.has(key(image)));
    const urls = missing.filter((image) => /^https?:/.test(image));
    if (urls.length) {
      const found = await this.ctx.discord.request<{ url: string; external_asset_path: string }[]>("POST", `/applications/${applicationId}/external-assets`, { body: { urls } });
      for (const { url, external_asset_path } of found) this.images.set(key(url), `mp:${external_asset_path}`);
    }
    if (missing.length > urls.length) {
      const assets = await this.ctx.discord.request<{ id: string; name: string }[]>("GET", `/oauth2/applications/${applicationId}/assets`);
      for (const { id, name } of assets) this.images.set(key(name), id);
    }
    const unknown = wanted.filter((image) => !this.images.has(key(image)));
    if (unknown.length) throw new Error(`Discord doesn't know the picture ${unknown.join(", ")}.`);
    return new Map(wanted.map((image) => [image, this.images.get(key(image)) ?? ""]));
  };

  private async publish() {
    const revision = ++this.revision;
    const profile = this.state.enabled ? this.current : undefined;
    let activity: Record<string, unknown> | null = null;
    let error = "";
    try {
      if (profile && !Object.keys(problemsOf(profile)).length) activity = await buildActivity(profile, Date.now(), this.resolve);
      if (revision === this.revision) await this.ctx.presence.setActivity(activity);
    } catch (reason) {
      error = reason instanceof Error ? reason.message : String(reason);
    }
    if (revision !== this.revision || error === this.state.error) return;
    this.state = { ...this.state, error };
    this.changed();
  }
}
