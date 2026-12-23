import { Tooltip, defineExtension, formatDate, useData, type User } from "@wailscord/api";
import { FriendsIcon } from "@wailscord/api/icons";
import { rankOf } from "./ranks";
import "./style.css";

const FRIEND = 1;

export default defineExtension(({ settings, ui }) => {
  const useSince = ({ id }: User) => useData((data) => data.getRelationships().find((entry) => entry.id === id && entry.type === FRIEND)?.since);

  ui.addSlot("user.badges", ({ user }) => {
    const since = useSince(user);
    const rank = rankOf(since, Date.now());
    if (!rank || !since) return null;
    return <Tooltip text={<><strong>{rank.name}</strong><br />{rank.after}<br />Since {formatDate(since, "LL")}</>}>
      <span className="friendship-badges-badge" role="img" aria-label={`${rank.name}. ${rank.after}.`}>{rank.symbol}</span>
    </Tooltip>;
  });

  ui.addSlot("message.decorations", ({ message }) => {
    const { chat } = settings.use();
    const since = useSince(message.author);
    if (chat !== true || !since) return null;
    return <Tooltip text="Friend"><span className="friendship-badges-friend"><FriendsIcon size="xxs" color="currentColor" aria-label="Friend" /></span></Tooltip>;
  });
});
