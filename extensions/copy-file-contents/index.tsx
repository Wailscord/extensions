import { useEffect, useState } from "react";
import { FileButton, defineExtension, mediaUrl, type Attachment } from "@wailscord/api";
import { CheckmarkLargeIcon, CopyIcon } from "@wailscord/api/icons";
import { MAX_BYTES, readText } from "./content";

export default defineExtension(({ ui }) => {
  async function copy({ url, content_type }: Attachment) {
    const text = fetch(mediaUrl(url)).then((answer) => readText(answer, content_type));
    try {
      await navigator.clipboard.write([new ClipboardItem({ "text/plain": text.then((content) => new Blob([content], { type: "text/plain" })) })]);
      return true;
    } catch (error) {
      console.error(error);
      ui.toast("Could not copy the file", { kind: "error" });
      return false;
    }
  }

  ui.addSlot("attachment.text", ({ attachment }) => {
    const [copied, setCopied] = useState(false);
    useEffect(() => {
      if (!copied) return;
      const timer = setTimeout(() => setCopied(false), 2000);
      return () => clearTimeout(timer);
    }, [copied]);
    const large = attachment.size > MAX_BYTES;
    return <FileButton label={large ? "This File Is Too Large to Copy" : copied ? "Copied" : "Copy File Contents"} disabled={large}
      onClick={() => void copy(attachment).then(setCopied)}>
      {copied ? <CheckmarkLargeIcon size="sm" /> : <CopyIcon size="sm" />}
    </FileButton>;
  });
});
