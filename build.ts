import { existsSync, readdirSync } from "node:fs";
import { build } from "vite";

const watch = process.argv.includes("--watch") ? {} : undefined;
const wanted = process.argv.slice(2).filter((name) => !name.startsWith("--"));
const names = wanted.length ? wanted : readdirSync("extensions").filter((name) => existsSync(`extensions/${name}/index.tsx`));

for (const name of names) {
  await build({
    configFile: false,
    logLevel: "warn",
    root: `extensions/${name}`,
    build: {
      watch,
      target: "es2023",
      emptyOutDir: true,
      lib: { entry: "index.tsx", formats: ["es"], fileName: "index", cssFileName: "index" },
      rollupOptions: { external: ["react", "react/jsx-runtime", "@wailscord/api", "@wailscord/api/icons"] },
    },
  });
}
console.log(`${names.length} frontends built`);
