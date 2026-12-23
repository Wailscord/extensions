import { expect, test } from "vitest";
import { typingText } from "./names";

test("a short list names everyone, a long one counts the rest", () => {
  expect(["Ada", "Ada,Milo", "Ada,Milo,Nova", "Ada,Milo,Nova,Kai"].map((names) => typingText(names.split(",")))).toEqual([
    "Ada is typing...", "Ada and Milo are typing...", "Ada, Milo and Nova are typing...", "Ada, Milo and 2 others are typing...",
  ]);
});
