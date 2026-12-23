import { useSyncExternalStore } from "react";
import type { ExtensionContext } from "@wailscord/api";

export interface Saved<T> {
  get(): T;
  use(): T;
  set(next: T): Promise<void>;
}

export async function openSaved<T>({ storage }: Pick<ExtensionContext, "storage">, key: string, standard: T): Promise<Saved<T>> {
  let value = await storage.get<T>(key) ?? standard;
  const listeners = new Set<() => void>();
  const get = () => value;
  const show = (next: T) => {
    value = next;
    for (const listener of listeners) listener();
  };
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  return {
    get,
    use: () => useSyncExternalStore(subscribe, get),
    async set(next) {
      const before = value;
      show(next);
      try {
        await storage.set(key, next);
      } catch (error) {
        if (value === next) show(before);
        throw error;
      }
    },
  };
}
