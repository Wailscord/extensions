import type { ExtensionContext } from "@wailscord/api";
import { DEFAULTS, withChange, type Config } from "./config";
import { Engine } from "./engine";

export class BuddyManager {
  private config = DEFAULTS;
  private engine?: Engine;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly ctx: ExtensionContext) {}

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => { this.listeners.delete(fn); };
  };

  get = () => this.config;

  async start() {
    this.config = { ...DEFAULTS, ...await this.ctx.storage.get<Partial<Config>>("config") };
    this.engine = new Engine(this.config, () => this.ctx.device.getSettings().reducedMotion === true);
    this.ctx.device.onSettingsChange(() => this.engine?.update(this.config));
    this.changed();
  }

  async save(change: Partial<Config>) {
    this.config = withChange(this.config, change);
    this.engine?.update(this.config);
    this.changed();
    await this.ctx.storage.set("config", this.config);
  }

  stop() {
    this.engine?.stop();
  }

  private changed() {
    for (const fn of this.listeners) fn();
  }
}
