export interface Queue {
  add(key: string, job: () => Promise<void>): void;
  remove(key: string): void;
  clear(): void;
}

export function createQueue(pause: number): Queue {
  const waiting = new Map<string, () => Promise<void>>();
  let running = false;

  async function run() {
    running = true;
    for (let next = [...waiting].at(-1); next; next = [...waiting].at(-1)) {
      const [key, job] = next;
      waiting.delete(key);
      await job().catch((error: unknown) => console.error(error));
      await new Promise((resolve) => setTimeout(resolve, pause));
    }
    running = false;
  }

  return {
    add(key, job) {
      waiting.set(key, job);
      if (!running) void run();
    },
    remove: (key) => { waiting.delete(key); },
    clear: () => { waiting.clear(); },
  };
}
