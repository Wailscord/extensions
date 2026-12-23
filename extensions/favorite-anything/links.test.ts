import { expect, test, vi } from "vitest";
import { Links } from "./links";

test("asks once for each link and reports files that are gone", async () => {
  const refreshUrls = vi.fn(async (urls: readonly string[]) => urls.map((url) => url === "gone" ? null : `${url}?ex=1`));
  const links = new Links({ refreshUrls });
  await links.resolve(["a", "gone"]);
  await expect(links.get("a")).resolves.toBe("a?ex=1");
  await expect(links.get("gone")).rejects.toThrow("no longer available");
  await links.get("b");
  expect(refreshUrls.mock.calls).toEqual([[["a", "gone"]], [["b"]]]);
});
