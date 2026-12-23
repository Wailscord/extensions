import type { ExtensionContext } from "@wailscord/api";

export type Fetch = ExtensionContext["fetch"];

export async function getJSON<T>(fetch: Fetch, name: string, address: string, params: Record<string, string>): Promise<T> {
  const answer = await fetch(`${address}?${new URLSearchParams(params)}`);
  if (!answer.ok) throw new Error(`${name} answered with the error ${answer.status}.`);
  return await answer.json() as T;
}
