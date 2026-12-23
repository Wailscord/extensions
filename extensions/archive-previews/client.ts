import type { Attachment, ExtensionContext } from "@wailscord/api";
import { sentence, type Listing } from "./tree";

export interface Source {
  url: string;
  name: string;
  inside: string[];
}

export const sourceOf = ({ url, filename }: Attachment, inside: string[] = []): Source => ({ url, name: filename, inside });

export function createClient({ backend }: Pick<ExtensionContext, "backend">) {
  async function call<T>(method: string, args: unknown): Promise<T> {
    try {
      return await backend.call<T>(method, args);
    } catch (error) {
      throw new Error(sentence(error instanceof Error ? error.message : String(error)));
    }
  }
  return {
    list: (source: Source) => call<Listing>("list", source),
    read: async (source: Source, path: string) => {
      const content = atob(await call<string | null>("read", { ...source, path }) ?? "");
      return Uint8Array.from(content, (char) => char.charCodeAt(0));
    },
  };
}

export type Client = ReturnType<typeof createClient>;
