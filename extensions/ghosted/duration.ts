const amount = String.raw`\d+(?:[.,]\d+)?`;
const unit = String.raw`(?:seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|wks?|w)`;
const part = new RegExp(String.raw`(${amount})\s*([smhdw])`, "gi");
const whole = new RegExp(String.raw`^${amount}\s*${unit}(?:\s*(?:,|and\b)?\s*${amount}\s*${unit})*$`, "i");
const lengths: Record<string, number> = { s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000, w: 604_800_000 };

/** Reads "30m", "1 day 2h" or "90 minutes" as milliseconds. A plain number counts hours, and anything unreadable is 0. */
export function readDuration(value: unknown): number {
  const typed = String(value ?? "").trim();
  const text = /^[\d.,]+$/.test(typed) ? `${typed}h` : typed;
  if (text.length > 64 || !whole.test(text)) return 0;
  let total = 0;
  for (const [, count, name] of text.matchAll(part)) total += Number(count.replace(",", ".")) * lengths[name.toLowerCase()];
  return total;
}
