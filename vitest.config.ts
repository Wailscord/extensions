import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const api = fileURLToPath(new URL("./shared/testing/api.ts", import.meta.url));

export default defineConfig({
  test: { include: ["extensions/**/*.test.ts", "shared/**/*.test.ts"], alias: { "@wailscord/api/icons": api, "@wailscord/api": api } },
});
