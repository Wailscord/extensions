export interface Conversation {
  id: string;
  group: boolean;
  lastMessage?: { id: string; authorId: string; bot: boolean; at: number };
}

export interface Rules {
  me: string;
  now: number;
  groups: boolean;
  bots: boolean;
  hours: number;
  dismissed: Record<string, string>;
}

export function isUnanswered({ id, group, lastMessage }: Conversation, { me, now, groups, bots, hours, dismissed }: Rules): boolean {
  if (!lastMessage || lastMessage.authorId === me || dismissed[id] === lastMessage.id) return false;
  if (group && !groups || lastMessage.bot && !bots) return false;
  return hours <= 0 || now - lastMessage.at <= hours * 3_600_000;
}
