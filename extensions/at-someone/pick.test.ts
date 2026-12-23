import { expect, test } from "vitest";
import { drawFrom, replaceSomeone } from "./pick";

test("each @someone is a different person while there are enough", () => {
  const ids = [...replaceSomeone("@someone and @someone, @someone!", drawFrom(["1", "2", "3"])).matchAll(/<@(\d)>/g)].map(([, id]) => id);
  expect(ids.toSorted()).toEqual(["1", "2", "3"]);
});

test("starts over when everybody had a turn", () => {
  expect(replaceSomeone("@someone @someone", drawFrom(["1"]))).toBe("<@1> <@1>");
});

test("only the exact word outside of code counts", () => {
  const text = "`@someone` mail@someone.com @someoneelse @@someone";
  expect(replaceSomeone(text, drawFrom(["1"]))).toBe(text);
});

test("stays as text if nobody is there", () => {
  expect(replaceSomeone("hi @someone", drawFrom<string>([]))).toBe("hi @someone");
});
