import { afterEach, expect, test, vi } from "vitest";
import { createQueue } from "./queue";
import { ReactorCache, reactionKey } from "./reactors";

const emoji = { id: null, name: "🔥" };
const event = (user_id: string, burst = false) => ({ message_id: "1", user_id, emoji, burst });
afterEach(() => vi.useRealTimers());

test("later reactions of others change the loaded list without a request", () => {
  const cache = new ReactorCache();
  const key = reactionKey("1", emoji, false);
  cache.set(key, ["5"], 1);
  cache.apply("MESSAGE_REACTION_ADD", event("6"), "me");
  cache.apply("MESSAGE_REACTION_ADD", event("me"), "me");
  cache.apply("MESSAGE_REACTION_ADD", event("7", true), "me");
  expect(cache.get(key)).toEqual({ users: ["5", "6"], total: 2 });
  cache.apply("MESSAGE_REACTION_REMOVE", event("5"), "me");
  expect(cache.get(key)).toEqual({ users: ["6"], total: 1 });
});

test("removing an emoji keeps the others", () => {
  const cache = new ReactorCache(), other = { id: "9", name: "blob" };
  cache.set(reactionKey("1", emoji, false), ["5"], 1);
  cache.set(reactionKey("1", other, false), ["5"], 1);
  cache.apply("MESSAGE_REACTION_REMOVE_EMOJI", event(""), "me");
  expect(cache.get(reactionKey("1", emoji, false))).toBeUndefined();
  expect(cache.get(reactionKey("1", other, false))).toBeDefined();
  cache.apply("MESSAGE_REACTION_REMOVE_ALL", event(""), "me");
  expect(cache.get(reactionKey("1", other, false))).toBeUndefined();
});

test("old lists are forgotten", () => {
  const cache = new ReactorCache();
  for (let i = 0; i < 501; i++) cache.set(String(i), [], 0);
  expect(cache.get("0")).toBeUndefined();
  expect(cache.get("500")).toBeDefined();
});

test("requests run one after the other with a pause, newest first, and leave the queue when scrolled away", async () => {
  vi.useFakeTimers();
  const queue = createQueue(250), done: string[] = [];
  const add = (key: string) => queue.add(key, async () => { done.push(key); });
  add("a");
  add("b");
  add("c");
  add("d");
  queue.remove("c");
  expect(done).toEqual(["a"]);
  await vi.advanceTimersByTimeAsync(249);
  expect(done).toEqual(["a"]);
  await vi.advanceTimersByTimeAsync(1);
  expect(done).toEqual(["a", "d"]);
  await vi.advanceTimersByTimeAsync(1000);
  expect(done).toEqual(["a", "d", "b"]);
});

test("a failed request doesn't stop the queue", async () => {
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
  const queue = createQueue(10), done: string[] = [];
  queue.add("a", async () => { throw new Error("offline"); });
  queue.add("b", async () => { done.push("b"); });
  await vi.advanceTimersByTimeAsync(20);
  expect(done).toEqual(["b"]);
});
