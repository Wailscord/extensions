import { expect, test, vi } from "vitest";
import type { Embed, ExtensionContext } from "@wailscord/api";
import { createLibrary } from "./library";

test("many videos in one render load two at a time", async () => {
  let active = 0, most = 0, done = 0;
  const fetch = async () => {
    most = Math.max(most, ++active);
    await new Promise((resolve) => setTimeout(resolve, 1));
    active--;
    done++;
    return new Response(null, { status: 404 });
  };
  const library = createLibrary({ fetch, hooks: { refresh() {} }, settings: { get: () => ({}) } } as unknown as ExtensionContext);
  for (let i = 10; i < 30; i++) library.replace({ provider: { name: "YouTube" }, video: { url: `https://www.youtube.com/embed/abcdefghi${i}` } } as Embed);
  await vi.waitFor(() => expect(done).toBe(20));
  expect(most).toBe(2);
});
