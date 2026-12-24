import { useEffect, useId, useMemo, useRef, useState, type SubmitEvent } from "react";
import { Button, Modal, Permissions, TextInput, defineExtension, emojiUrl, isPrivateChannel, type ExtensionContext, type Message, type MessageContext } from "@wailscord/api";
import { ReactionIcon } from "@wailscord/api/icons";
import { emojiNames, spell } from "./letters";
import "./style.css";

const LIMIT = 20;
const PAUSE = 300;

const character = ({ data }: ExtensionContext, name: string) => {
  const emoji = data.getEmoji(name);
  return emoji?.type === "unicode" ? emoji.surrogates : undefined;
};

function usedNames(ctx: ExtensionContext, { reactions = [] }: Message) {
  const used = new Set(reactions.filter(({ emoji }) => !emoji.id).map(({ emoji }) => emoji.name));
  return new Set(emojiNames.filter((name) => used.has(character(ctx, name) ?? "")));
}

function ReactionDialog({ ctx, message, close }: { ctx: ExtensionContext; message: Message; close(): void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(0);
  const [error, setError] = useState("");
  const form = useId(), open = useRef(true);
  useEffect(() => {
    open.current = true;
    return () => { open.current = false; };
  }, []);
  const spelling = useMemo(() => {
    const current = ctx.data.getMessage(message.channel_id, message.id) ?? message;
    return spell(text, usedNames(ctx, current), LIMIT - (current.reactions?.length ?? 0));
  }, [ctx, message, text]);
  const emoji = "names" in spelling ? spelling.names.flatMap((name) => character(ctx, name) ?? []) : [];

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    if (busy || !emoji.length) return;
    setBusy(true);
    setError("");
    try {
      for (let i = done; i < emoji.length; i++) {
        if (!open.current) return;
        await ctx.discord.request("PUT", `/channels/${message.channel_id}/messages/${message.id}/reactions/${encodeURIComponent(emoji[i])}/@me`,
          { query: { location: "Message Context Menu", type: "0" } });
        setDone(i + 1);
        await new Promise((resolve) => setTimeout(resolve, PAUSE));
      }
      if (open.current) close();
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : String(problem));
      setBusy(false);
    }
  }

  return <Modal title="React with text" size="small" onClose={close} onClosing={() => { open.current = false; }} footer={<>
    <Button variant="secondary" onClick={close}>Cancel</Button>
    <Button type="submit" form={form} disabled={!emoji.length} submitting={busy}>React</Button>
  </>}>
    <form id={form} onSubmit={(event) => void submit(event)}>
      <TextInput label="Text" autoFocus autoComplete="off" disabled={busy} value={text} error={"problem" in spelling ? spelling.problem : error}
        onChange={(next) => { setText(next); setDone(0); setError(""); }} />
      <div className="reaction-messages-preview" data-busy={done > 0 || busy || undefined}>
        {emoji.map((surrogates, i) => <img key={surrogates} src={emojiUrl(surrogates)} alt={surrogates} data-done={i < done || undefined} draggable={false} />)}
      </div>
    </form>
  </Modal>;
}

export default defineExtension((ctx) => {
  const { data, ui } = ctx;
  const canReact = ({ message, channel }: MessageContext) => !((message.flags ?? 0) & 64) &&
    (isPrivateChannel(channel) || data.hasPermission(Permissions.ADD_REACTIONS, channel.id));
  ui.addContextMenuItem("message", {
    id: "react-with-text",
    label: "React with Text",
    icon: ReactionIcon,
    visible: canReact,
    onSelect: ({ message }) => ui.openModal((close) => <ReactionDialog ctx={ctx} message={message} close={close} />),
  });
});
