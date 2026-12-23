import { expect, test, vi } from "vitest";
import { buildActivity, newProfile, problemsOf, type Profile } from "./profile";

const profile = (change: Partial<Profile>): Profile => ({ ...newProfile("Test"), name: "Chess", time: "none", ...change });
const none = async () => new Map<string, string>();

test("an activity contains only what the profile sets", async () => {
  expect(await buildActivity(profile({}), 5, none)).toEqual({ name: "Chess", type: 0, flags: 1 });
  expect(await buildActivity(profile({ type: "streaming", streamUrl: "https://twitch.tv/a", time: "now", details: "Finals", partySize: 1, partyMax: 4,
    buttons: [{ label: "Watch", url: "https://a.example" }] }), 5, none)).toEqual({
    name: "Chess", type: 1, flags: 1, url: "https://twitch.tv/a", details: "Finals", timestamps: { start: 5 }, party: { size: [1, 4] },
    buttons: ["Watch"], metadata: { button_urls: ["https://a.example"] },
  });
});

test("pictures are resolved with the application", async () => {
  const resolve = vi.fn(async () => new Map([["https://a.example/x.png", "mp:external/x"]]));
  const id = "123456789012345678";
  const activity = await buildActivity(profile({ applicationId: id, largeImage: "https://a.example/x.png", largeText: "Board" }), 5, resolve);
  expect(resolve).toHaveBeenCalledWith(id, ["https://a.example/x.png"]);
  expect(activity).toMatchObject({ application_id: id, assets: { large_image: "mp:external/x", large_text: "Board" } });
});

test("mistakes are named at their field", () => {
  expect(problemsOf(profile({}))).toEqual({});
  const bad = problemsOf(profile({ name: " ", applicationId: "12", type: "streaming", streamUrl: "https://a.example", largeImage: "cover", detailsUrl: "javascript:1",
    buttons: [{ label: "", url: "https://a.example" }], partySize: 5, partyMax: 4, time: "custom", start: 9, end: 8 }));
  expect(Object.keys(bad).sort()).toEqual(["applicationId", "buttons", "detailsUrl", "end", "name", "partyMax", "streamUrl"]);
  expect(problemsOf(profile({ largeImage: "cover" }))).toEqual({ largeImage: expect.stringContaining("application ID") });
});
