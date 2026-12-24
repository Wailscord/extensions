import type { TypedCommand } from "@wailscord/api";

export function openedCommand(matches: readonly TypedCommand[], argument: string): TypedCommand | undefined {
  if (matches.length !== 1) return;
  const [{ options }] = matches;
  const optional = options.length > 0 && !options.some(({ required }) => required);
  return !argument && optional ? undefined : matches[0];
}
