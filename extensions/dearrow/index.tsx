import { useSyncExternalStore } from "react";
import { Tooltip, defineExtension } from "@wailscord/api";
import { videoId } from "./branding";
import { createLibrary } from "./library";
import "./style.css";

export default defineExtension((ctx) => {
  const library = createLibrary(ctx);

  function Toggle({ id }: { id: string }) {
    const state = useSyncExternalStore(library.subscribe, () => library.state(id));
    if (state === "none") return null;
    const replaced = state === "replaced";
    const label = replaced ? "Show the Original" : "Show the DeArrow Version";
    return <Tooltip text={label}>
      <button type="button" className="dearrow-toggle" aria-label={label} aria-pressed={replaced} onClick={() => library.toggle(id)}>
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
          <circle cx="10" cy="10" r="10" fill="#1213bd" /><circle cx="10" cy="10" r="7" fill="#88c9f9" /><circle cx="10" cy="10" r="3.5" fill="#0a62a5" />
        </svg>
      </button>
    </Tooltip>;
  }

  ctx.hooks.add("message.embed", (embed) => library.replace(embed));
  ctx.settings.onChange(library.settingsChanged);
  ctx.ui.addSlot("message.embed", ({ embed }) => {
    const { button } = ctx.settings.use();
    const id = videoId(embed);
    return id && button !== false ? <Toggle id={id} /> : null;
  });
  return library.stop;
});
