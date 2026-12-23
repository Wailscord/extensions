import type { Attachment, ExtensionContext, Message } from "@wailscord/api";

export async function loadMessage({ data, discord }: Pick<ExtensionContext, "data" | "discord">, [channelId, messageId]: string[]): Promise<Message> {
  const known = data.getMessage(channelId, messageId);
  if (known) return known;
  const page = await discord.request<Message[]>("GET", `/channels/${channelId}/messages`, { query: { limit: "1", around: messageId } });
  const found = page.find(({ id }) => id === messageId);
  if (!found) throw new Error("This message doesn't exist any more.");
  return found;
}

export async function loadAttachment(ctx: Pick<ExtensionContext, "data" | "discord">, ids: string[]): Promise<Attachment> {
  const { attachments } = await loadMessage(ctx, ids);
  const found = attachments.find(({ id }) => id === ids[2]);
  if (!found) throw new Error("This message has no such file.");
  return found;
}
