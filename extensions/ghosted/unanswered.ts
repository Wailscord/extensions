export interface Conversation {
  id: string;
  group: boolean;
  lastMessage?: { id: string; authorId: string; bot: boolean; at: number; reacted: boolean };
}

export interface Rules {
  me: string;
  now: number;
  groups: boolean;
  bots: boolean;
  showAfter: number;
  hideAfter: number;
  dismissed: Record<string, string>;
}

function waitsForAnswer({ id, group, lastMessage }: Conversation, { me, groups, bots, dismissed }: Rules): boolean {
  if (!lastMessage || lastMessage.authorId === me || lastMessage.reacted || dismissed[id] === lastMessage.id) return false;
  return (!group || groups) && (!lastMessage.bot || bots);
}

export function isUnanswered(conversation: Conversation, rules: Rules): boolean {
  if (!conversation.lastMessage || !waitsForAnswer(conversation, rules)) return false;
  const age = rules.now - conversation.lastMessage.at;
  return age >= rules.showAfter && (rules.hideAfter <= 0 || age <= rules.hideAfter);
}

/** How long until the ghost appears or disappears by itself. */
export function nextChange(conversation: Conversation, rules: Rules): number | undefined {
  if (!conversation.lastMessage || !waitsForAnswer(conversation, rules)) return undefined;
  const age = rules.now - conversation.lastMessage.at;
  if (age < rules.showAfter) return rules.showAfter - age;
  return rules.hideAfter > 0 && age <= rules.hideAfter ? rules.hideAfter - age + 1 : undefined;
}
