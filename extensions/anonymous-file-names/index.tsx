import { useLayoutEffect, useRef } from "react";
import { UploadButton, defineExtension } from "@wailscord/api";
import { IncognitoIcon } from "./IncognitoIcon";
import { anonymousName } from "./names";

export default defineExtension(({ composer, hooks, settings, ui }) => {
  const originals = new WeakMap<File, File>(), choices = new WeakMap<File, boolean>();
  const wanted = (original: File) => choices.get(original) ?? settings.get().always !== false;

  function exchange(channelId: string, file: File) {
    const original = originals.get(file);
    const next = original ?? new File([file], anonymousName(file.name, settings.get()), { type: file.type, lastModified: file.lastModified });
    if (!original) originals.set(next, file);
    return composer.replaceFile(channelId, file, next);
  }

  function NameButton({ channelId, file }: { channelId: string; file: File }) {
    const { always } = settings.use();
    const original = originals.get(file) ?? file, anonymous = original !== file;
    const last = useRef(original);
    useLayoutEffect(() => {
      const choice = choices.get(last.current);
      if (choice !== undefined && !choices.has(original)) choices.set(original, choice);
      last.current = original;
      if (wanted(original) !== anonymous) exchange(channelId, file);
    }, [always, channelId, file]);
    const toggle = () => {
      const before = wanted(original);
      choices.set(original, !anonymous);
      if (!exchange(channelId, file)) choices.set(original, before);
    };
    return <UploadButton label={anonymous ? "Keep File Name" : "Anonymize File Name"} pressed={anonymous} onClick={toggle}>
      <IncognitoIcon off={!anonymous} />
    </UploadButton>;
  }

  hooks.add("upload.filename", (name, { file }) => originals.has(file) || !wanted(file) ? name : anonymousName(name, settings.get()));
  ui.addSlot("upload.actions", NameButton);
});
