import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { Button, EmptyState, Text, emojiUrl, useData, type ExtensionContext, type PickableEmoji } from "@wailscord/api";
import { emojiKey, moveTo, stepIndex } from "./order";

export const emojiPicture = (emoji: PickableEmoji) => emoji.type === "custom" ? emojiUrl(emoji.id, { animated: emoji.animated, size: 48 }) : emojiUrl(emoji.surrogates);

function EmojiButton({ ctx, id, picked, onClick }: { ctx: ExtensionContext; id: string; picked: boolean; onClick(): void }) {
  const emoji = ctx.data.getEmoji(id);
  const name = emoji?.type === "custom" ? emoji.name : id;
  return <button type="button" className="drag-favourite-emotes-emoji" aria-label={name} aria-pressed={picked} title={`:${name}:`} onClick={onClick}>
    {emoji && <img src={emojiPicture(emoji)} alt="" draggable={false} />}
  </button>;
}

function columnsOf(grid: HTMLElement): number {
  const cells = [...grid.children] as HTMLElement[];
  const wrapped = cells.findIndex((cell) => cell.offsetTop !== cells[0].offsetTop);
  return wrapped < 0 ? cells.length : wrapped;
}

export function Arrange({ ctx, onSaved }: { ctx: ExtensionContext; onSaved?(): void }) {
  const saved = useData((data) => data.getFavoriteEmojis().map(emojiKey).join(" "));
  const [draft, setDraft] = useState<readonly string[]>();
  const [picked, setPicked] = useState<string>();
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => { void ctx.favorites.load(); }, [ctx]);
  useLayoutEffect(() => { grid.current?.querySelector<HTMLElement>("[aria-pressed=true]")?.focus(); }, [draft]);
  const order = draft ?? (saved ? saved.split(" ") : []);
  const pickedEmoji = picked ? ctx.data.getEmoji(picked) : undefined;

  function choose(key: string) {
    if (picked && picked !== key) setDraft(moveTo(order, picked, order.indexOf(key)));
    setPicked(picked ? undefined : key);
  }
  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape" && picked) {
      event.stopPropagation();
      return setPicked(undefined);
    }
    const cells = [...event.currentTarget.children];
    const index = cells.indexOf(event.target as Element);
    const next = index < 0 ? undefined : stepIndex(event.key, index, columnsOf(event.currentTarget), cells.length);
    if (next === undefined) return;
    event.preventDefault();
    if (picked) setDraft(moveTo(order, picked, next));
    else (cells[next] as HTMLElement).focus();
  }
  function save() {
    ctx.favorites.setEmojiOrder(order);
    setDraft(undefined);
    setPicked(undefined);
    onSaved?.();
  }
  if (!order.length) return <EmptyState title="No favorite emoji yet">Right-click an emoji in the picker to add it to your favorites.</EmptyState>;
  return <div className="drag-favourite-emotes-arrange">
    <div className="drag-favourite-emotes-bar">
      <Text aria-live="polite">{pickedEmoji ? `Choose the new place for :${pickedEmoji.type === "custom" ? pickedEmoji.name : picked}:, or use the arrow keys.` : "Choose an emoji to move it."}</Text>
      <Button size="small" disabled={!draft} onClick={save}>Save</Button>
    </div>
    <div ref={grid} className="drag-favourite-emotes-grid" role="group" aria-label="Favorite emoji" onKeyDown={onKeyDown}>
      {order.map((key) => <EmojiButton key={key} ctx={ctx} id={key} picked={key === picked} onClick={() => choose(key)} />)}
    </div>
  </div>;
}
