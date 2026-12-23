import { expect, test } from "vitest";
import { describe, findRemovals, type Snapshot } from "./removals";

const before: Snapshot = {
  friends: { 1: "Ada", 2: "Milo" }, requests: { 3: "Nova" }, groups: { 4: "Weekend" },
  servers: { 5: { name: "Lounge", roles: { 6: "Mod", 7: "Artist" } }, 8: { name: "Old", roles: { 9: "Member" } } },
};
const after: Snapshot = { friends: { 2: "Milo" }, requests: {}, groups: {}, servers: { 5: { name: "Lounge", roles: { 7: "Artist" } } } };
const none = new Set<string>();

test("everything that disappeared is reported once", () => {
  expect(findRemovals(before, after, none, none).map(describe)).toEqual([
    "Ada is no longer your friend.", "The friend request from Nova was withdrawn.", "You are no longer in the group Weekend.",
    "You lost the role Mod in Lounge.", "You are no longer in the server Old.",
  ]);
});

test("the user's own changes and accepted requests are left out", () => {
  expect(findRemovals(before, after, new Set(["3"]), new Set(["1", "4", "5", "8"]))).toEqual([]);
});
