import { defineExtension, getLocale } from "@wailscord/api";
import { parseTime } from "./parse";

export default defineExtension(({ hooks }) => {
  hooks.add("timestamp.suggestions", (found, { query }) => found.length ? found : parseTime(query, getLocale()));
});
