import type { PickableEmoji } from "@wailscord/api";

export const emojiKey = (emoji: PickableEmoji) => emoji.type === "custom" ? emoji.id : emoji.names[0];

export function moveBeside(order: readonly string[], key: string, target: string, after: boolean): string[] | undefined {
  if (key === target || !order.includes(key) || !order.includes(target)) return;
  const rest = order.filter((other) => other !== key);
  const next = rest.toSpliced(rest.indexOf(target) + Number(after), 0, key);
  return next.every((other, index) => other === order[index]) ? undefined : next;
}

export function moveTo(order: readonly string[], key: string, index: number): readonly string[] {
  const target = order[Math.max(0, Math.min(index, order.length - 1))];
  return moveBeside(order, key, target, order.indexOf(target) > order.indexOf(key)) ?? order;
}

const STEPS: Record<string, (index: number, columns: number, count: number) => number> = {
  ArrowLeft: (index) => index - 1,
  ArrowRight: (index) => index + 1,
  ArrowUp: (index, columns) => index - columns,
  ArrowDown: (index, columns) => index + columns,
  Home: () => 0,
  End: (_index, _columns, count) => count - 1,
};

export function stepIndex(key: string, index: number, columns: number, count: number): number | undefined {
  const step = Object.hasOwn(STEPS, key) ? STEPS[key](index, columns, count) : undefined;
  return step === undefined ? undefined : Math.max(0, Math.min(step, count - 1));
}
