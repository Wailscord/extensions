import type { TypedCommand } from "@wailscord/api";
import { expect, test } from "vitest";
import { openedCommand } from "./typed";

const command = (id: string, ...required: boolean[]): TypedCommand =>
  ({ id, applicationId: "1", name: "play", options: required.map((needed, i) => ({ name: `option${i}`, type: 3, required: needed })) });

test("opens the only command with that name", () => {
  const play = command("1", true, false), ping = command("2");
  expect(openedCommand([play], "")).toBe(play);
  expect(openedCommand([play], "a song")).toBe(play);
  expect(openedCommand([ping], "")).toBe(ping);
});

test("waits for text if every option is optional, so that Enter can run the command without any", () => {
  const help = command("1", false, false);
  expect(openedCommand([help], "")).toBeUndefined();
  expect(openedCommand([help], "music")).toBe(help);
});

test("doesn't guess between the commands of several apps", () => {
  expect(openedCommand([command("1", true), command("2", true)], "a song")).toBeUndefined();
});
