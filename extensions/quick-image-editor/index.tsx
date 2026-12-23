import { UploadButton, defineExtension } from "@wailscord/api";
import { MagicWandIcon } from "@wailscord/api/icons";
import { Editor } from "./Editor";
import { registerTools } from "./tools";
import "./style.css";

export default defineExtension((ctx) => {
  const { composer, ui } = ctx;
  ui.addSlot("upload.actions", ({ channelId, file }) => {
    if (!file.type.startsWith("image/")) return null;
    const edit = () => ui.openModal((close) => <Editor file={file} onClose={close} onDone={(next) => {
      if (composer.replaceFile(channelId, file, next)) close();
      else ui.toast("Could not replace the picture", { kind: "error" });
    }} />);
    return <UploadButton label="Add Headpat or Speech Bubble" onClick={edit}><MagicWandIcon size="xs" color="currentColor" /></UploadButton>;
  });
  registerTools(ctx);
});
