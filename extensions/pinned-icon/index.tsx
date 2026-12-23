import { Tooltip, defineExtension } from "@wailscord/api";
import { PinIcon } from "@wailscord/api/icons";
import "./style.css";

export default defineExtension(({ ui }) => {
  ui.addSlot("message.accessories", ({ message }) => message.pinned
    ? <Tooltip text="Pinned"><span className="pinned-icon" role="img" aria-label="Pinned"><PinIcon size="xs" color="currentColor" /></span></Tooltip>
    : null);
});
