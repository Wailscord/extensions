import type { TimestampSuggestion } from "@wailscord/api";

const unit = String.raw`(?:seconds?|secs?|s|minutes?|mins?|m|hours?|hrs?|h|days?|d|weeks?|wks?|w)`;
const amount = String.raw`\d+(?:\.\d+)?\s*${unit}`;
const duration = new RegExp(String.raw`^(?:([+-])\s*|(in)\s+)?((?:${amount}\s*(?:(?:,|and)\s*)?)*${amount})(\s+ago)?$`, "i");
const part = new RegExp(String.raw`(\d+(?:\.\d+)?)\s*([smhdw])`, "gi");
const unitSeconds: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86_400, w: 604_800 };

const zone = String.raw`(?:(?:utc|gmt)\s*(?:(?<sign>[+-])(?<zoneHour>1[0-4]|0?\d)(?::?(?<zoneMinute>[0-5]\d))?(?!\d))?|(?<name>[a-z_]+(?:\/[a-z0-9_+-]+)+))`;
const time = String.raw`(?<hour>\d{1,2})(?::?(?<minute>\d{2}))?\s*(?<half>[ap]m\b)?`;
const zoned = [new RegExp(`^${zone}\\s*${time}$`, "i"), new RegExp(`^${time}\\s*${zone}$`, "i")];

const dayLength = 86_400_000;
const latest = 8.64e15;

type Offset = (at: number) => number;

function dayLabel(at: number, now: number, locale: string): string | undefined {
  const days = Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / dayLength);
  if (Math.abs(days) > 1) return;
  const label = new Intl.RelativeTimeFormat(locale, { numeric: "auto" }).format(days, "day");
  return label[0].toLocaleUpperCase(locale) + label.slice(1);
}

function choices(at: number, now: number, locale: string, format = "s", divider = false): TimestampSuggestion[] {
  const timestamp = String(Math.round(at / 1000));
  return [{ timestamp, format, description: dayLabel(at, now, locale), divider }, ...["f", "F", "R"].map((other) => ({ timestamp, format: other }))];
}

function namedOffset(name: string): Offset {
  const format = new Intl.DateTimeFormat("en-US", { timeZone: name, timeZoneName: "longOffset" });
  return (at) => {
    const text = format.formatToParts(at).find(({ type }) => type === "timeZoneName")?.value ?? "";
    const [, sign, hours, minutes] = /([+-])(\d{2}):(\d{2})/.exec(text) ?? [];
    return sign ? (sign === "-" ? -1 : 1) * (Number(hours) * 60 + Number(minutes)) : 0;
  };
}

function readOffset({ name, sign, zoneHour = 0, zoneMinute = 0 }: Record<string, string | undefined | number>): Offset | undefined {
  const fixed = (sign === "-" ? -1 : 1) * (Number(zoneHour) * 60 + Number(zoneMinute));
  if (!name) return () => fixed;
  try {
    return namedOffset(String(name));
  } catch {
    return undefined;
  }
}

function instant(wall: number, offset: Offset): number {
  const before = offset(wall - dayLength), after = offset(wall + dayLength);
  const valid = [Math.max(before, after), Math.min(before, after)].find((minutes) => offset(wall - minutes * 60_000) === minutes);
  return wall - (valid ?? before) * 60_000;
}

function zonedTime(text: string, now: number, locale: string): TimestampSuggestion[] {
  const groups = zoned.map((form) => form.exec(text)?.groups).find((found) => found != null);
  if (!groups) return [];
  const half = groups.half?.toLowerCase(), minute = Number(groups.minute ?? 0);
  let hour = Number(groups.hour);
  if (minute > 59 || (half ? hour < 1 || hour > 12 : hour > 23)) return [];
  if (half) hour = hour % 12 + (half === "pm" ? 12 : 0);
  const offset = readOffset(groups);
  if (!offset) return [];
  const there = new Date(now + offset(now) * 60_000);
  const wall = Date.UTC(there.getUTCFullYear(), there.getUTCMonth(), there.getUTCDate(), hour, minute);
  const today = instant(wall, offset);
  const next = today < now ? instant(wall + dayLength, offset) : today;
  return [
    { timestamp: String(Math.round(next / 1000)), format: "t", description: "Time only" },
    ...choices(next, now, locale, "s", true),
    ...(next === today ? [] : choices(today, now, locale, "s", true)),
  ];
}

export function parseTime(query: string, locale: string, now = Date.now()): TimestampSuggestion[] {
  const text = query.trim();
  if (!text || text.length > 64) return [];
  const [, sign, ahead, parts, ago] = duration.exec(text) ?? [];
  if (!parts) return zonedTime(text, now, locale);
  if (ago && (sign || ahead)) return [];
  let seconds = 0, exact = false;
  for (const [, count, name] of parts.matchAll(part)) {
    const key = name.toLowerCase();
    seconds += Number(count) * unitSeconds[key];
    exact ||= key === "s";
  }
  const at = now + (sign === "-" || ago ? -seconds : seconds) * 1000;
  return Math.abs(at) < latest ? choices(at, now, locale, exact ? "S" : "s") : [];
}
