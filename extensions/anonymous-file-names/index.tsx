import { useState } from "react";
import { UploadButton, defineExtension, type ExtensionContext } from "@wailscord/api";
import { IncognitoIcon } from "./IncognitoIcon";
import { anonymousName } from "./names";

type Choices = WeakMap<File, boolean>;

function NameButton({ file, choices, settings }: { file: File; choices: Choices; settings: ExtensionContext["settings"] }) {
  const { always } = settings.use();
  const [chosen, setChosen] = useState(() => choices.get(file));
  const anonymous = chosen ?? always !== false;
  function toggle() {
    choices.set(file, !anonymous);
    setChosen(!anonymous);
  }
  return <UploadButton label={anonymous ? "Keep File Name" : "Anonymize File Name"} pressed={anonymous} onClick={toggle}>
    <IncognitoIcon off={!anonymous} />
  </UploadButton>;
}

export default defineExtension(({ hooks, settings, ui }) => {
  const choices: Choices = new WeakMap();
  hooks.add("upload.filename", (name, { file }) => {
    const values = settings.get();
    return choices.get(file) ?? values.always !== false ? anonymousName(name, values) : name;
  });
  ui.addSlot("upload.actions", ({ file }) => <NameButton file={file} choices={choices} settings={settings} />);
});
