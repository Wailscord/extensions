import { defineExtension } from "@wailscord/api";
import { openedCommand } from "./typed";

export default defineExtension(({ hooks }) => {
  hooks.add("command.typed", (command, { matches, argument }) => command ?? openedCommand(matches, argument));
});
