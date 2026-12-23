import type { ExtensionContext, Message } from "@wailscord/api";
import { loadMessage } from "../../shared/messages";
import type { Editor } from "./editor";
import { describe } from "./files";

interface AddArguments {
  message: string[];
  filename: string;
  text?: string;
  base64?: string;
  description?: string;
  spoiler?: boolean;
}

const list = ({ attachments }: Message) => ({ attachments: attachments.map(describe) });

function content({ filename, text, base64 }: AddArguments): File {
  if (text !== undefined && base64 === undefined) return new File([text], filename, { type: "text/plain" });
  if (base64 !== undefined && text === undefined) return new File([Uint8Array.from(atob(base64), (char) => char.charCodeAt(0))], filename);
  throw new Error("Give either text or base64.");
}

export function registerTools(ctx: ExtensionContext, editor: Editor) {
  ctx.tools.handle<{ message: string[] }>("list", async ({ arguments: { message } }) => list(await loadMessage(ctx, message)));
  ctx.tools.handle<AddArguments>("add", async ({ arguments: args }) => {
    const { message, description, spoiler } = args;
    return list(await editor.add(message, [{ file: content(args), description, spoiler }]));
  });
  ctx.tools.handle<{ attachment: string[]; description?: string; spoiler?: boolean }>("change", async ({ arguments: { attachment, description, spoiler } }) => {
    if (description === undefined && spoiler === undefined) throw new Error("Give a description or spoiler.");
    return list(await editor.change(attachment, { change: { id: attachment[2], description, is_spoiler: spoiler } }));
  });
  ctx.tools.handle<{ attachment: string[] }>("remove", async ({ arguments: { attachment } }) => list(await editor.change(attachment, { remove: attachment[2] })));
}
