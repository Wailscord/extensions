import { beforeAll, expect, test, vi } from "vitest";

beforeAll(() => { vi.stubGlobal("Path2D", class {}); });

test("a tool refuses values outside of its limits and names the argument", async () => {
  const { bubbleFrom, circleFrom, withDefaults } = await import("./tools");
  expect(() => circleFrom({ caption_size: 90 } as object)).toThrow("caption_size has to be a number from 3 to 50.");
  expect(() => bubbleFrom({ side: "left" as "above" })).toThrow("side has to be one of above, below.");
  expect(() => bubbleFrom({ fill: "red" as "discord" })).toThrow("fill has to be transparent, discord or a color such as #ff0000.");
  expect(() => circleFrom({ arrows: 9 })).toThrow("arrows has to be a number from 0 to 5.");
  expect(withDefaults({ handX: 0 }, { hand_x: 20 }, { handX: [0, 50] })).toEqual({ handX: 20 });
});

test("the standard tool call gives the same picture as the editor", async () => {
  const { bubbleFrom, circleFrom } = await import("./tools"), { BUBBLE } = await import("./bubble"), { CIRCLE } = await import("./circle");
  expect(bubbleFrom({})).toEqual(BUBBLE);
  expect(circleFrom({})).toEqual(CIRCLE);
  expect(circleFrom({ caption: "", deep_fry: true, arrows: 1 })).toMatchObject({ caption: "", fry: true, arrows: [CIRCLE.arrows[0]] });
});
