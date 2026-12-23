import { useState } from "react";
import { MessageButton, defineExtension, type Message } from "@wailscord/api";
import { CloudDownloadIcon } from "@wailscord/api/icons";
import { report } from "./report";

const LABEL = "Download All Attachments";

export default defineExtension(({ data, files, settings, ui }) => {
  const running = new Set<string>();
  const available = ({ attachments, channel_id, state }: Message) => attachments.length > 1 && !state && data.canDownload(channel_id);

  async function download({ id, channel_id, attachments }: Message) {
    if (running.has(id)) return;
    running.add(id);
    try {
      const result = await files.saveAttachments({ channelId: channel_id, messageId: id, attachmentIds: attachments.map((file) => file.id), askForFolder: settings.get().ask === true });
      if (result) ui.toast(report(result), { kind: result.failed ? "error" : "success" });
    } catch (error) {
      console.error(error);
      ui.toast("Could not save the files", { kind: "error" });
    } finally {
      running.delete(id);
    }
  }

  ui.addSlot("message.toolbar", ({ message }) => {
    const [busy, setBusy] = useState(false);
    if (!available(message)) return null;
    return <MessageButton label={LABEL} disabled={busy} onClick={() => {
      setBusy(true);
      void download(message).finally(() => setBusy(false));
    }}><CloudDownloadIcon size="sm" /></MessageButton>;
  });
  ui.addContextMenuItem("message", { id: "download-all", label: LABEL, icon: CloudDownloadIcon, visible: ({ message }) => available(message), onSelect: ({ message }) => download(message) });
});
