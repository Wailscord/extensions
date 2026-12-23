import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { createZip } from "./zip";

const read = `import json,sys,zipfile
z=zipfile.ZipFile(sys.argv[1])
print(json.dumps([z.testzip(),[[i.filename,z.read(i).decode(),list(i.date_time)] for i in z.infolist()]]))`;

test("another program can read the archive", () => {
  const folder = mkdtempSync(join(tmpdir(), "zip-"));
  try {
    const path = join(folder, "test.zip");
    const text = (value: string) => new TextEncoder().encode(value);
    writeFileSync(path, createZip([{ name: "emoji/caf\u00e9.png", data: text("hello") }, { name: "empty.txt", data: text("") }], new Date(2026, 11, 23, 14, 5, 6)));
    expect(JSON.parse(execFileSync("python3", ["-c", read, path], { encoding: "utf8" }))).toEqual([null, [
      ["emoji/caf\u00e9.png", "hello", [2026, 12, 23, 14, 5, 6]], ["empty.txt", "", [2026, 12, 23, 14, 5, 6]],
    ]]);
  } finally {
    rmSync(folder, { recursive: true });
  }
});
