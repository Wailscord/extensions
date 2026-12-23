import { useEffect, useState } from "react";
import { Button, Text, defineExtension, type ExtensionContext } from "@wailscord/api";
import "./style.css";

function Returned({ presence, settings }: ExtensionContext) {
  const { stay } = settings.use();
  const [idle, setIdle] = useState(false);
  const [back, setBack] = useState(false);
  useEffect(() => presence.onIdleChange((next) => {
    setIdle(next);
    setBack(false);
  }), [presence]);
  useEffect(() => {
    if (!idle) return;
    const show = () => setBack(true);
    const events = ["pointermove", "pointerdown", "keydown"] as const;
    for (const event of events) window.addEventListener(event, show, { once: true });
    return () => { for (const event of events) window.removeEventListener(event, show); };
  }, [idle]);
  if (stay !== true || !idle || !back) return null;
  return <div className="custom-idle-notice" role="status">
    <Text variant="body-sm/medium" color="inherit">Welcome back! Your status is still idle.</Text>
    <Button size="tiny" variant="overlay-primary" onClick={() => presence.leaveIdle()}>Go Online</Button>
    <Button size="tiny" variant="overlay-secondary" onClick={() => setBack(false)}>Stay Idle</Button>
  </div>;
}

export default defineExtension((ctx) => {
  const { hooks, settings, ui } = ctx;
  hooks.add("presence.idleAfter", (minutes) => {
    const { after } = settings.get();
    return typeof after === "number" && after >= 0 ? after : minutes;
  });
  hooks.add("presence.leaveIdle", (automatic) => automatic && settings.get().stay !== true);
  ui.addSlot("app.overlays", () => <Returned {...ctx} />);
});
