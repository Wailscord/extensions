import type { ExtensionContext, Message, UploadInput } from "@wailscord/api";
import { loadMessage } from "../../shared/messages";
import { canChangeFiles, filesAfter, type Edit } from "./files";

const editedAt = ({ edited_timestamp }: Message) => Date.parse(edited_timestamp ?? "") || 0;

export function createEditor(ctx: Pick<ExtensionContext, "data" | "discord">) {
  const { data, discord } = ctx;
  const queues = new Map<string, Promise<unknown>>();

  const saved = new Map<string, Message>();

  async function newest(ids: string[]) {
    const message = await loadMessage(ctx, ids), own = saved.get(ids[1]);
    if (!own) return message;
    if (editedAt(message) <= editedAt(own)) return own;
    saved.delete(ids[1]);
    return message;
  }

  async function load(ids: string[]) {
    const message = await newest(ids);
    if (!canChangeFiles(message, data.getCurrentUser()?.id)) throw new Error("Only files of the user's own messages can change.");
    return message;
  }

  async function save(ids: string[], edit: Edit) {
    const [channelId, messageId] = ids;
    const attachments = filesAfter(await load(ids), edit);
    if (data.getChannel(channelId)?.thread_metadata?.archived) await discord.request("PATCH", `/channels/${channelId}`, { body: { archived: false } });
    const message = await discord.request<Message>("PATCH", `/channels/${channelId}/messages/${messageId}`, { body: { attachments } });
    saved.set(messageId, message);
    return message;
  }

  function change(ids: string[], edit: Edit): Promise<Message> {
    const id = ids[1];
    const next = (queues.get(id) ?? Promise.resolve()).then(() => save(ids, edit));
    const settled = next.catch(() => undefined).then(() => { if (queues.get(id) === settled) queues.delete(id); });
    queues.set(id, settled);
    return next;
  }

  async function add(ids: string[], files: UploadInput[]): Promise<Message> {
    filesAfter(await load(ids), { add: files.map(({ file: { name } }) => ({ id: "", filename: name, uploaded_filename: "" })) });
    return change(ids, { add: await discord.upload(ids[0], files) });
  }

  return { add, change };
}

export type Editor = ReturnType<typeof createEditor>;
