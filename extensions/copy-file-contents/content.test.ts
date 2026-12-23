import { expect, test } from "vitest";
import { readText } from "./content";

test("the text keeps every character of the file", async () => {
  expect(await readText(new Response("a\r\n\u200db\t"), "text/plain")).toBe("a\r\n\u200db\t");
});

test("the charset of the file decides how to read it", async () => {
  const latin = () => new Response(new Uint8Array([0xe9]));
  expect(await readText(latin(), "text/plain; charset=iso-8859-1")).toBe("é");
  expect(await readText(latin(), "text/plain; charset=unknown")).toBe("\ufffd");
});

test("an expired file is an error and not its error page", async () => {
  await expect(readText(new Response("This content is no longer available.", { status: 404 }), undefined)).rejects.toThrow("404");
});
