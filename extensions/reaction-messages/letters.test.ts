import { expect, test } from "vitest";
import { emojiNames, spell } from "./letters";

const write = (text: string, taken: string[] = [], room = 20) => {
  const spelling = spell(text, new Set(taken), room);
  return "names" in spelling ? spelling.names.map((name) => name.replace("regional_indicator_", "")).join(" ") : spelling.problem;
};

test("uses letters, then other emoji that look like a repeated letter", () => {
  expect(write("Hey")).toBe("h e y");
  expect(spell("b", new Set(), 20)).toEqual({ names: ["regional_indicator_b"] });
  expect(spell("bob", new Set(), 20)).toEqual({ names: ["regional_indicator_b", "regional_indicator_o", "b"] });
  expect(spell("cool", new Set(), 20)).toEqual({ names: ["regional_indicator_c", "regional_indicator_o", "o2", "regional_indicator_l"] });
  expect(write("24!")).toBe("two four exclamation");
});

test("ignores spaces, case and accents", () => {
  expect(write(" Žltý kôň ")).toBe("z l t y k o n");
});

test("uses an emoji with several letters only if a letter runs out", () => {
  expect(write("ok")).toBe("o k");
  expect(write("ngn")).toBe("ng n");
  expect(write("ngng")).toBe("n g ng");
});

test("two characters never share an emoji", () => {
  expect(write("s$")).toBe("s heavy_dollar_sign");
  expect(write("ss$")).toBe("This text needs the same emoji twice.");
  expect(write("oooo0")).toBe("This text needs the same emoji twice.");
  expect(write("ooo0")).toBe("o o2 o zero");
});

test("skips reactions that the message already has", () => {
  expect(spell("b", new Set(["regional_indicator_b"]), 20)).toEqual({ names: ["b"] });
  expect(write("d", ["regional_indicator_d"])).toBe('This message already has every emoji for "d".');
});

test("says why a text doesn't work", () => {
  expect(write("daddy")).toBe('You can use "d" only once here.');
  expect(write("bbb")).toBe('You can use "b" only 2 times here.');
  expect(write("a.b")).toBe('There is no emoji for ".".');
  expect(write("constructor")).toBe("c o n s t r u copyright cross o2 registered");
  expect(write("hey", [], 2)).toBe("This message has room for 2 more reactions, but the text needs 3.");
  expect(write("hey", [], 0)).toBe("This message has no room for more reactions.");
  expect(write("")).toBe("");
});

test("finds an answer quickly for a long text with many repeated letters", () => {
  const started = performance.now();
  write("mmmoooovvvxxxxhhhaabbccqwertyzz!!??");
  write("abababababababababababababababababababab");
  expect(performance.now() - started).toBeLessThan(500);
  expect(new Set(emojiNames).size).toBe(emojiNames.length);
});
