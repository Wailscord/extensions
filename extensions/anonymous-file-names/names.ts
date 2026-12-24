const characters = "0123456789bdfhjkmnpqrstvwxz";
const ending = /(?:\.tar)?\.[^.\s/\\]+$/i;
const typedEnding = /\.[a-z][a-z0-9]{1,4}$/i;
const spoiler = "SPOILER_";

function randomName(length: unknown): string {
  const count = typeof length === "number" && length >= 1 ? Math.min(Math.floor(length), 100) : 7;
  return Array.from({ length: count }, () => characters[Math.floor(Math.random() * characters.length)]).join("");
}

export function anonymousName(name: string, { method, length, name: fixed }: Record<string, unknown>, now = Date.now()): string {
  const prefix = name.startsWith(spoiler) ? spoiler : "";
  const extension = ending.exec(name.slice(prefix.length))?.[0] ?? "";
  if (method === "timestamp") return `${prefix}${now}${extension}`;
  if (method === "fixed") return `${prefix}${typeof fixed === "string" && fixed.trim().replace(typedEnding, "") || "file"}${extension}`;
  return prefix + randomName(length) + extension;
}
