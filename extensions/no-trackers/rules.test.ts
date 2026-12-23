import { expect, test } from "vitest";
import { changeOutsideCode } from "../../shared/code";
import bundled from "./rules.json";
import { cleanLinks, compactRules, makeCleaner, type Rules } from "./rules";

const clean = makeCleaner(bundled as Rules, true);
const cleanText = (text: string) => cleanLinks(text, clean);

test("removes tracking fields and keeps the others exactly as written", () => {
  expect(clean("https://example.com/a%20b?q=x%20y&utm_source=chat&ok=1+2#part")).toBe("https://example.com/a%20b?q=x%20y&ok=1+2#part");
  expect(clean("https://example.com/?utm_source=chat")).toBe("https://example.com/");
  expect(clean("https://example.com/list?a&b=")).toBe("https://example.com/list?a&b=");
  expect(clean("https://example.com/#utm_source=chat")).toBe("https://example.com/");
  expect(clean("https://example.com/#intro")).toBe("https://example.com/#intro");
});

test("applies the rules of a site only to that site", () => {
  expect(clean("https://www.amazon.com/dp/B01/ref=sxin_0_pb?__mk_de_DE=A&keywords=tea&qid=151&rnid=2")).toBe("https://www.amazon.com/dp/B01");
  expect(clean("https://example.com/?keywords=tea")).toBe("https://example.com/?keywords=tea");
});

test("keeps referral codes unless the user wants them gone", () => {
  const link = "https://www.amazon.com/dp/B01?tag=friend-20";
  expect(clean(link)).toBe(link);
  expect(makeCleaner(bundled as Rules, false)(link)).toBe("https://www.amazon.com/dp/B01");
});

test("leaves the text around a link alone", () => {
  expect(cleanText("**https://a.com/?utm_source=x** and ||https://a.com/?b=1&utm_source=x||, ok")).toBe("**https://a.com/** and ||https://a.com/?b=1||, ok");
  expect(cleanText("[shop](https://a.com/?utm_source=x), <https://a.com/?fbclid=1>.")).toBe("[shop](https://a.com/), <https://a.com/>.");
  expect(cleanText("(see https://a.com/wiki/A_(b)?utm_source=x)")).toBe("(see https://a.com/wiki/A_(b))");
  expect(cleanText("https://exa mple https://")).toBe("https://exa mple https://");
});

test("skips code", () => {
  const link = "https://a.com/?utm_source=x";
  expect(changeOutsideCode(`${link} \`${link}\` \`\`\`\n${link}\n\`\`\` ${link}`, cleanText)).toBe(`https://a.com/ \`${link}\` \`\`\`\n${link}\n\`\`\` https://a.com/`);
  expect(changeOutsideCode(`a \` b ${link}`, cleanText)).toBe("a ` b https://a.com/");
});

test("rejects an update that is not a rule list", () => {
  expect(() => compactRules({ message: "moved" })).toThrow();
  expect(() => compactRules({ providers: {} })).toThrow();
});
