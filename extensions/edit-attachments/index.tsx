import { useEffect, useRef, useState } from "react";
import { Button, Text, defineExtension, type Message } from "@wailscord/api";
import { FileUpIcon } from "@wailscord/api/icons";
import { createEditor } from "./editor";
import { MAX_FILES, canChangeFiles } from "./files";
import { registerTools } from "./tools";
import "./style.css";

export default defineExtension((ctx) => {
  const editor = createEditor(ctx);

  function AddFiles({ message }: { message: Message }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const box = useRef<HTMLDivElement>(null);
    const input = useRef<HTMLInputElement>(null);
    const full = message.attachments.length >= MAX_FILES;

    async function add(files: File[]) {
      if (!files.length || busy) return;
      setBusy(true);
      setError("");
      try {
        await editor.add([message.channel_id, message.id], files.map((file) => ({ file })));
      } catch (failure) {
        setError(failure instanceof Error ? failure.message : String(failure));
      } finally {
        setBusy(false);
      }
    }

    useEffect(() => {
      const paste = (event: ClipboardEvent) => {
        const files = [...event.clipboardData?.files ?? []];
        if (!files.length || !(event.target instanceof Node) || !box.current?.parentElement?.contains(event.target)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        void add(files);
      };
      document.addEventListener("paste", paste, true);
      return () => document.removeEventListener("paste", paste, true);
    });

    return <div ref={box} className="edit-attachments">
      <input ref={input} type="file" multiple hidden onChange={({ currentTarget }) => {
        const files = [...currentTarget.files ?? []];
        currentTarget.value = "";
        void add(files);
      }} />
      <Button size="small" variant="secondary" icon={FileUpIcon} submitting={busy} disabled={full} onClick={() => input.current?.click()}>Add Files</Button>
      <Text variant="body-xs/normal" color={error ? "text-feedback-critical" : "text-muted"} role={error ? "alert" : undefined}>
        {error || (full ? `A message can have up to ${MAX_FILES} files.` : busy ? "Uploading" : "You can also paste them into the text.")}
      </Text>
    </div>;
  }

  ctx.ui.addSlot("message.editor", ({ message }) => canChangeFiles(message, ctx.data.getCurrentUser()?.id) ? <AddFiles message={message} /> : null);
  registerTools(ctx, editor);
});
