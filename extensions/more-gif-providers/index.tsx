import { ContextMenu, Popout, defineExtension, getLocale, type GifSource } from "@wailscord/api";
import { FiltersHorizontalIcon } from "@wailscord/api/icons";
import { giphy } from "./giphy";
import { mixSources } from "./mix";
import { tenor } from "./tenor";
import "./style.css";

const PROVIDERS = [{ key: "klipy", label: "Klipy" }, { key: "tenor", label: "Tenor" }, { key: "giphy", label: "GIPHY" }] as const;
const MAXIMUM = 50;
type Provider = (typeof PROVIDERS)[number]["key"];

export default defineExtension(({ discord, fetch, hooks, settings, tools, ui }) => {
  const enabled = (values = settings.get()) => PROVIDERS.map(({ key }) => key).filter((key) => values[key] !== false);
  let last: { state: string; source: GifSource } | undefined;

  hooks.add("gif.source", (klipy) => {
    const locale = getLocale();
    const state = JSON.stringify([enabled(), locale]);
    if (last?.state === state) return last.source;
    const all = { klipy, tenor: tenor(fetch, locale), giphy: giphy(fetch, locale) };
    const [first = "klipy", ...others] = enabled();
    last = { state, source: mixSources([all[first], ...others.map((key) => all[key])]) };
    return last.source;
  });

  function Providers() {
    const chosen = enabled(settings.use());
    return <Popout position="bottom" align="right" renderPopout={({ closePopout }) => <ContextMenu inline aria-label="GIF providers" onClose={closePopout}
      items={PROVIDERS.map(({ key, label }) => ({ type: "checkbox", id: key, label, checked: chosen.includes(key), disabled: chosen.length === 1 && chosen[0] === key,
        action: () => { void settings.set(key, !chosen.includes(key)); } }))} />}>
      <button type="button" className="more-gif-providers-button" aria-label="Choose GIF providers" title="Choose GIF providers"><FiltersHorizontalIcon size="md" /></button>
    </Popout>;
  }
  ui.addSlot("gif.picker.header", Providers);

  tools.handle<{ query: string; provider: Provider; limit?: number }>("search", async ({ arguments: { query, provider, limit = 10 } }) => {
    const count = Math.max(1, Math.min(limit, MAXIMUM));
    const found = provider === "klipy"
      ? await discord.request<{ url: string; gif_src: string }[]>("GET", "/gifs/search", { query: { q: query, media_format: "webm", locale: getLocale(), limit: String(count) } })
      : await (provider === "tenor" ? tenor(fetch, getLocale()) : giphy(fetch, getLocale())).search(query, { limit: count, format: "webm" });
    return found.map(({ url, gif_src }) => ({ url, picture: gif_src }));
  });
});
