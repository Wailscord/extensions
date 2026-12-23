import { expect, test } from "vitest";
import { implicitIds } from "./people";

const affinities = [{ other_user_id: "1", communication_probability: 0.2 }, { other_user_id: "2", communication_probability: 0.9 }, { other_user_id: "3", vc_probability: 0.5 }];

test("people with a relationship are left out and the closest come first", () => {
  expect(implicitIds(affinities, new Set(["2"]), true, String)).toEqual(["3", "1"]);
  expect(implicitIds(affinities, new Set(), false, (id) => ({ 1: "Zoe", 2: "Ada", 3: "Max" })[id] ?? "")).toEqual(["2", "3", "1"]);
});
