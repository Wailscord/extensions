import { expect, test } from "vitest";
import { buildTree, firstOpen, formatSize, isArchive, pictureType, readText } from "./tree";

test("files appear in their folders even if the archive doesn't list the folders", () => {
  const tree = buildTree([{ path: "src/b10.ts", size: 1 }, { path: "src/b9.ts", size: 1 }, { path: "readme.md", size: 2 }, { path: "src/lib", dir: true }, { path: "src/lib/x.ts", size: 3 }]);
  expect(tree.map(({ name }) => name)).toEqual(["src", "readme.md"]);
  expect(tree[0].children.map(({ name }) => name)).toEqual(["lib", "b9.ts", "b10.ts"]);
  expect(tree[0].children[0].children).toMatchObject([{ path: "src/lib/x.ts", size: 3 }]);
});

test("a chain of single folders starts open", () => {
  expect(firstOpen(buildTree([{ path: "app/src/a.ts" }, { path: "app/src/b.ts" }]))).toEqual(["app", "app/src"]);
  expect(firstOpen(buildTree([{ path: "a.ts" }]))).toEqual([]);
  expect(firstOpen(buildTree([{ path: `${"d/".repeat(100)}a.ts` }]))).toHaveLength(5);
});

test("a hostile file name can't look like another object", () => {
  const tree = buildTree([{ path: "__proto__/constructor", size: 1 }, { path: "constructor.zip" }]);
  expect(tree[0].children[0].name).toBe("constructor");
  expect(pictureType("a.constructor")).toBeUndefined();
});

test("only text shows as text", () => {
  expect(readText(new TextEncoder().encode("héllo"))).toBe("héllo");
  expect(readText(new Uint8Array([1, 0, 2]))).toBeUndefined();
  expect(readText(new Uint8Array([0xff, 0xfe, 65]))).toBeUndefined();
});

test("archives are known by their name", () => {
  for (const name of ["a.ZIP", "a.tar.gz", "a.tgz", "a.7z", "a.txz", "a.tar.zst", "a.bz2"]) expect(isArchive(name)).toBe(true);
  for (const name of ["zip", "a.zip.exe", "a.txt"]) expect(isArchive(name)).toBe(false);
  expect(formatSize(999)).toBe("999 bytes");
  expect(formatSize(1_500_000)).toBe("1.4 MB");
});
