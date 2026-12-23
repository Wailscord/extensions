import { useEffect, useState } from "react";
import { Button, Modal, Text, defineExtension, mediaUrl, type Guild } from "@wailscord/api";
import { DownloadIcon } from "@wailscord/api/icons";
import { createZip } from "../../shared/zip";
import { listAssets, safeName, type Asset } from "./assets";
import { downloadAssets, splitEntries, type Progress } from "./download";
import "./style.css";

const PAUSE = 150;
const PART = 40 * 1024 * 1024;

async function load(url: string, signal: AbortSignal) {
  const answer = await fetch(mediaUrl(url), { signal });
  if (!answer.ok) throw new Error(`Discord answered with the error ${answer.status}.`);
  return new Uint8Array(await answer.arrayBuffer());
}

const count = (amount: number, one: string, many = `${one}s`) => `${amount} ${amount === 1 ? one : many}`;

export default defineExtension(({ data, files, tools, ui }) => {
  const emojis = (guildId: string) => listAssets(data.getEmojis(guildId), []);
  const stickers = (guildId: string) => listAssets([], data.getStickers(guildId));
  const everything = (guildId: string) => listAssets(data.getEmojis(guildId), data.getStickers(guildId));

  async function run(guild: Guild, assets: Asset[], label: string, onProgress: (progress: Progress) => void, signal: AbortSignal) {
    const pause = () => new Promise<void>((resolve) => { setTimeout(resolve, PAUSE); });
    const { entries, failed } = await downloadAssets(assets, { load, pause, onProgress, signal });
    if (!entries.length) throw new Error("Nothing could be downloaded.");
    const parts = splitEntries(entries, PART);
    for (const [index, part] of parts.entries()) {
      signal.throwIfAborted();
      const name = `${safeName(guild.name)} ${label}${parts.length > 1 ? ` ${index + 1}` : ""}.zip`;
      if (!await files.save(new File([createZip(part)], name, { type: "application/zip" }))) return;
    }
    if (failed.length) ui.toast(`Saved ${count(entries.length, "file")}. ${count(failed.length, "file")} could not be downloaded.`, { kind: "error" });
    else ui.toast(`Saved ${count(entries.length, "file")}`, { kind: "success" });
  }

  function Download({ guild, assets, label, close }: { guild: Guild; assets: Asset[]; label: string; close(): void }) {
    const [{ done, total, name }, setProgress] = useState<Progress>({ done: 0, total: assets.length, name: "" });
    useEffect(() => {
      const stop = new AbortController();
      run(guild, assets, label, setProgress, stop.signal).catch((error: unknown) => {
        if (!stop.signal.aborted) ui.toast(error instanceof Error ? error.message : String(error), { kind: "error" });
      }).finally(() => { if (!stop.signal.aborted) close(); });
      return () => stop.abort();
    }, [guild, assets, label, close]);
    return <Modal size="small" title={`Download from ${guild.name}`} dismissable={false} onClose={close} footer={<Button variant="secondary" onClick={close}>Cancel</Button>}>
      <div className="server-emoji-dumper">
        <progress max={total} value={done} aria-label="Progress" />
        <Text variant="body-sm/normal" color="text-muted" lineClamp={1}>{done < total ? `${done + 1} of ${total}: ${name}` : "Creating the ZIP file"}</Text>
      </div>
    </Modal>;
  }

  const start = (guild: Guild, assets: Asset[], label: string) => { ui.openModal((close) => <Download guild={guild} assets={assets} label={label} close={close} />); };

  ui.addContextMenuItem("guild", {
    id: "server-emoji-dumper",
    label: "Download Emoji and Stickers",
    icon: DownloadIcon,
    children: [
      { id: "all", label: "Everything", visible: ({ guild }) => emojis(guild.id).length > 0 && stickers(guild.id).length > 0, onSelect: ({ guild }) => start(guild, everything(guild.id), "emoji and stickers") },
      { id: "emoji", label: ({ guild }) => `Emoji (${emojis(guild.id).length})`, visible: ({ guild }) => emojis(guild.id).length > 0, onSelect: ({ guild }) => start(guild, emojis(guild.id), "emoji") },
      { id: "stickers", label: ({ guild }) => `Stickers (${stickers(guild.id).length})`, visible: ({ guild }) => stickers(guild.id).length > 0, onSelect: ({ guild }) => start(guild, stickers(guild.id), "stickers") },
    ],
  });
  tools.handle("list", ({ targets = [] }) => everything(targets[0].ids[0]).map(({ id, name, kind, url }) => ({ id, name, kind, url })));
});
