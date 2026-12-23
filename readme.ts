import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";

interface Manifest {
  name: string;
  description: string;
  tools?: unknown[];
}

const start = "<!-- extensions -->\n", end = "<!-- /extensions -->";
const rows = readdirSync("extensions").filter((id) => existsSync(`extensions/${id}/manifest.json`)).map((id) => {
  const { name, description, tools } = JSON.parse(readFileSync(`extensions/${id}/manifest.json`, "utf8")) as Manifest;
  return { name, row: `| [${name}](extensions/${id}) | ${description} | ${tools?.length ?? ""} |` };
}).sort((a, b) => a.name.localeCompare(b.name)).map(({ row }) => row);

const readme = readFileSync("README.md", "utf8");
const [before, rest] = readme.split(start), after = rest?.split(end)[1];
if (before === undefined || after === undefined) throw new Error("README.md has no place for the list");
const table = `| Extension | What it does | Agent tools |\n|---|---|---|\n${rows.join("\n")}\n`;
const next = `${before}${start}\n${table}\n${end}${after}`;
if (process.argv.includes("--check") && next !== readme) throw new Error("The list in README.md is old. Run npm run readme");
writeFileSync("README.md", next);
