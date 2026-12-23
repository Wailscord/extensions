import type { Attachment, Message, UploadedFile } from "@wailscord/api";

export const MAX_FILES = 10;
const LOCKED_FLAGS = 1 << 13 | 1 << 14 | 1 << 15;
const MESSAGE = 0, REPLY = 19;

export function canChangeFiles(message: Message, userId: string | undefined): boolean {
  return message.author.id === userId && (message.type === MESSAGE || message.type === REPLY) && !message.state && !message.poll &&
    !message.message_snapshots?.length && !((message.flags ?? 0) & LOCKED_FLAGS);
}

export interface Edit {
  add?: UploadedFile[];
  remove?: string;
  change?: { id: string; description?: string; is_spoiler?: boolean };
}

export function filesAfter({ attachments, content }: Pick<Message, "attachments" | "content">, { add = [], remove, change }: Edit) {
  const target = remove ?? change?.id;
  if (target && !attachments.some(({ id }) => id === target)) throw new Error("This message has no such file.");
  const kept = attachments.filter(({ id }) => id !== remove).map(({ id }) => id === change?.id ? change : { id });
  if (kept.length + add.length > MAX_FILES) throw new Error(`A message can have up to ${MAX_FILES} files.`);
  if (!content && !kept.length && !add.length) throw new Error("A message without text needs at least one file.");
  return [...kept, ...add];
}

export function describe({ id, filename, content_type, size, width, height, description, flags = 0, url }: Attachment) {
  return { id, filename, type: content_type, size, width: width ?? undefined, height: height ?? undefined, description, spoiler: (flags & 8) !== 0 || filename.startsWith("SPOILER_"), url };
}
