import { useState } from "react";
import { Tooltip, defineExtension, useData } from "@wailscord/api";
import "./style.css";

const AT_ONCE = 100;
const PAUSE = 1000;

export default defineExtension(({ data, guilds, settings, tools, ui }) => {
  const chosen = () => {
    const { servers, dms } = settings.get();
    return [
      ...(servers !== false ? data.getGuilds().flatMap(({ id }) => data.getUnreadChannels(id)) : []),
      ...(dms === true ? data.getUnreadChannels(null) : []),
    ];
  };

  async function read(ids: string[]) {
    for (let start = 0; start < ids.length; start += AT_ONCE) {
      if (start) await new Promise((resolve) => { setTimeout(resolve, PAUSE); });
      await guilds.markRead(ids.slice(start, start + AT_ONCE));
    }
    return ids.length;
  }

  function ReadAll() {
    settings.use();
    const some = useData(() => chosen().length > 0);
    const [busy, setBusy] = useState(false);
    const run = async () => {
      setBusy(true);
      try {
        await read(chosen());
      } catch (error) {
        ui.toast(error instanceof Error ? error.message : String(error), { kind: "error" });
      }
      setBusy(false);
    };
    return <Tooltip text="Read All" position="right">
      <button type="button" className="read-all-notifications-button" aria-label="Read All" disabled={busy || !some} onClick={() => void run()}>
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m2.5 12.5 4.5 4.5L16 7.5M11 16l1 1 9.5-9.5" />
        </svg>
      </button>
    </Tooltip>;
  }

  ui.addSlot("guilds.top", ReadAll);
  tools.handle<{ guild_id: string }>("read_server", async ({ arguments: { guild_id } }) => ({ channels: await read(data.getUnreadChannels(guild_id)) }));
});
