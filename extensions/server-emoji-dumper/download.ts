import type { ZipEntry } from "../../shared/zip";
import type { Asset } from "./assets";

export interface Progress {
  done: number;
  total: number;
  name: string;
}

interface Options {
  load(url: string, signal: AbortSignal): Promise<Uint8Array>;
  pause(): Promise<void>;
  onProgress(progress: Progress): void;
  signal: AbortSignal;
}

export async function downloadAssets(assets: readonly Asset[], { load, pause, onProgress, signal }: Options): Promise<{ entries: ZipEntry[]; failed: string[] }> {
  const entries: ZipEntry[] = [], failed: string[] = [];
  for (const [index, { name, path, url }] of assets.entries()) {
    if (index) await pause();
    signal.throwIfAborted();
    onProgress({ done: index, total: assets.length, name });
    try {
      entries.push({ name: path, data: await load(url, signal) });
    } catch (error) {
      signal.throwIfAborted();
      console.error("[server-emoji-dumper]", name, error);
      failed.push(name);
    }
  }
  onProgress({ done: assets.length, total: assets.length, name: "" });
  return { entries, failed };
}

export function splitEntries(entries: readonly ZipEntry[], limit: number): ZipEntry[][] {
  const parts: ZipEntry[][] = [];
  let left = 0;
  for (const entry of entries) {
    if (!parts.length || entry.data.length > left) {
      parts.push([]);
      left = limit;
    }
    parts.at(-1)?.push(entry);
    left -= entry.data.length;
  }
  return parts;
}
