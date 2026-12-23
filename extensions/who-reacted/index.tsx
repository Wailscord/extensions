import { useEffect, useRef, useSyncExternalStore } from "react";
import { Permissions, defineExtension, isPrivateChannel, isThread, useData, type Message, type Reaction, type SlotProps } from "@wailscord/api";
import { createQueue } from "./queue";
import { ReactorCache, reactionKey } from "./reactors";
import { createVisibility } from "./visibility";
import "./style.css";

const SHOWN = 5;
const PAUSE = 250;
const BLOCKED = 2;
const EVENTS = ["MESSAGE_REACTION_ADD", "MESSAGE_REACTION_REMOVE", "MESSAGE_REACTION_REMOVE_ALL", "MESSAGE_REACTION_REMOVE_EMOJI"];

export default defineExtension(({ data, discord, openProfile, settings, ui }) => {
  const cache = new ReactorCache();
  const queue = createQueue(PAUSE);
  const visibility = createVisibility();

  async function load(key: string, message: Message, { emoji }: Reaction, burst: boolean, others: number) {
    const users = await discord.getReactionUsers(message, emoji, { burst, limit: others < 3 ? 3 : 100 });
    const me = data.getCurrentUser()?.id;
    cache.set(key, users.map(({ id }) => id).filter((id) => id !== me), others);
  }

  function Reactors({ message, reaction, burst, count, clickable }: SlotProps["message.reaction"] & { count: number; clickable: boolean }) {
    const box = useRef<HTMLSpanElement>(null);
    const visible = visibility.use(box);
    const mine = burst ? reaction.me_burst : reaction.me;
    const key = reactionKey(message.id, reaction.emoji, burst);
    const others = count - (mine ? 1 : 0);
    const known = useSyncExternalStore(cache.subscribe, () => cache.get(key));
    const current = others === 0 || known?.total === others;
    const me = data.getCurrentUser()?.id;
    const people = useData((client) => {
      const users = [...mine && me ? [me] : [], ...known?.users ?? []];
      if (!users.length) return [];
      const hidden = new Set(client.getRelationships().filter(({ type, user_ignored }) => type === BLOCKED || user_ignored).map(({ id }) => id));
      const guildId = client.getChannel(message.channel_id)?.guild_id;
      return users.filter((id) => !hidden.has(id)).slice(0, SHOWN).flatMap((id) => [id, client.getAvatarUrl(id, guildId)]);
    });

    useEffect(() => {
      if (!visible || current) return;
      queue.add(key, () => load(key, message, reaction, burst, others));
      return () => queue.remove(key);
    }, [visible, current, key, message, reaction, burst, others]);

    const size = Math.min(current ? people.length / 2 : count, SHOWN);
    return <span ref={box} className="who-reacted">
      {Array.from({ length: size }, (_, i) => {
        const [id, avatar] = people.slice(2 * i);
        return id ? <img key={id} src={avatar} alt="" draggable={false} onClick={clickable ? (event) => {
          event.stopPropagation();
          openProfile(id, data.getChannel(message.channel_id)?.guild_id);
        } : undefined} /> : <i key={i} />;
      })}
      {count > size && size > 0 && <span className="who-reacted-more">+{count - size}</span>}
    </span>;
  }

  function writable(message: Message) {
    const channel = data.getChannel(message.channel_id);
    if (!channel || isPrivateChannel(channel)) return true;
    return data.hasPermission(isThread(channel) ? Permissions.SEND_MESSAGES_IN_THREADS : Permissions.SEND_MESSAGES, channel.id);
  }

  ui.addSlot("message.reaction", (props) => {
    const { clickable, reactionLimit, userLimit, readOnly } = settings.use();
    const { message, reaction, burst } = props;
    const allowed = useData(() => readOnly !== false || writable(message));
    const count = burst ? reaction.count_details.burst : reaction.count_details.normal;
    const limit = Number(userLimit);
    if (!allowed || (message.reactions?.length ?? 0) > Number(reactionLimit ?? 8) || limit > 0 && count > limit) return null;
    return <Reactors {...props} count={count} clickable={clickable !== false} />;
  });
  for (const type of EVENTS) discord.on(type, ({ d }) => cache.apply(type, d as Parameters<ReactorCache["apply"]>[1], data.getCurrentUser()?.id));
  discord.on("READY", () => cache.clear());

  return () => {
    queue.clear();
    visibility.stop();
  };
});
