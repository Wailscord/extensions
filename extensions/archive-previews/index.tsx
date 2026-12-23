import { useMemo, useState } from "react";
import { Button, Code, CopyButton, Modal, Text, defineExtension, type AttachmentContext } from "@wailscord/api";
import { ChevronSmallDownIcon, ChevronSmallUpIcon } from "@wailscord/api/icons";
import { loadAttachment } from "../../shared/messages";
import { createClient, sourceOf, type Source } from "./client";
import { Contents, type Actions } from "./Contents";
import { baseName, extension, isArchive, pictureType, readText } from "./tree";
import "./style.css";

const MAX_BYTES = 64 * 1024 * 1024;
const SHOWN_CHARACTERS = 200_000;
const TOOL_CHARACTERS = 50_000;
const TOOL_ENTRIES = 1000;

export default defineExtension((ctx) => {
  const { files, tools, ui } = ctx;
  const client = createClient(ctx);
  let picture: string | undefined;

  const failed = (error: unknown) => ui.toast(error instanceof Error ? error.message : String(error), { kind: "error" });
  const save = (name: string, bytes: Uint8Array<ArrayBuffer>) => files.save(new File([bytes], name)).catch(failed);

  function showPicture(name: string, type: string, bytes: Uint8Array<ArrayBuffer>) {
    if (picture) URL.revokeObjectURL(picture);
    picture = URL.createObjectURL(new Blob([bytes], { type }));
    ui.openMedia([{ url: picture, filename: name }]);
  }

  function showText(path: string, bytes: Uint8Array<ArrayBuffer>) {
    const name = baseName(path), text = readText(bytes);
    ui.openModal((close) => <Modal title={name} size="large" onClose={close} footer={<>
      {text !== undefined && <CopyButton text={text} label="Copy" variant="secondary" size="medium" />}
      <Button onClick={() => void save(name, bytes)}>Save</Button>
    </>}>
      {text === undefined ? <Text>This file has no preview. You can save it.</Text> : <>
        <pre className="archive-previews-text"><Code language={extension(path)} text={text.slice(0, SHOWN_CHARACTERS)} /></pre>
        {text.length > SHOWN_CHARACTERS && <Text variant="body-sm/normal" color="text-muted">This is only the start. Save the file to see all of it.</Text>}
      </>}
    </Modal>);
  }

  const actions: Actions = {
    async open(source, path) {
      if (isArchive(path)) {
        const inner: Source = { ...source, inside: [...source.inside, path] };
        ui.openModal((close) => <Modal title={baseName(path)} onClose={close}><Contents source={inner} client={client} actions={actions} /></Modal>);
        return;
      }
      try {
        const bytes = await client.read(source, path), type = pictureType(path);
        if (type) showPicture(baseName(path), type, bytes);
        else showText(path, bytes);
      } catch (error) {
        failed(error);
      }
    },
    async save(source, path) {
      try {
        await save(baseName(path), await client.read(source, path));
      } catch (error) {
        failed(error);
      }
    },
  };

  function Preview({ attachment }: AttachmentContext) {
    const [open, setOpen] = useState(false);
    const { url, filename } = attachment;
    const source = useMemo<Source>(() => ({ url, name: filename, inside: [] }), [url, filename]);
    return <div className="archive-previews">
      <button type="button" className="archive-previews-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? <ChevronSmallUpIcon size="xs" color="currentColor" /> : <ChevronSmallDownIcon size="xs" color="currentColor" />}
        {open ? "Hide Contents" : "Show Contents"}
      </button>
      {open && <Contents source={source} client={client} actions={actions} />}
    </div>;
  }

  ui.addSlot("attachment.file", (props) => isArchive(props.attachment.filename) && props.attachment.size <= MAX_BYTES ? <Preview {...props} /> : null);

  tools.handle<{ attachment: string[]; inside?: string[] }>("list", async ({ arguments: { attachment, inside } }) => {
    const { entries, total, warning } = await client.list(sourceOf(await loadAttachment(ctx, attachment), inside));
    return { warning, unpacked_size: total, count: entries.length, entries: entries.slice(0, TOOL_ENTRIES), cut_off: entries.length > TOOL_ENTRIES };
  });
  tools.handle<{ attachment: string[]; path: string; inside?: string[]; offset?: number }>("read", async ({ arguments: { attachment, path, inside, offset = 0 } }) => {
    const text = readText(await client.read(sourceOf(await loadAttachment(ctx, attachment), inside), path));
    if (text === undefined) throw new Error("This file is not text.");
    return { text: text.slice(offset, offset + TOOL_CHARACTERS), length: text.length, cut_off: text.length > offset + TOOL_CHARACTERS };
  });
  return () => { if (picture) URL.revokeObjectURL(picture); };
});
