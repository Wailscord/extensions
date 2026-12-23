import { useMemo, useState } from "react";
import { Button, EmptyState, FormSection, Modal, Text, TextInput, emojiUrl, useData, type ExtensionContext, type PickableEmoji } from "@wailscord/api";
import { XSmallIcon } from "@wailscord/api/icons";
import type { Saved } from "../../shared/saved";
import { emojiKey, emojiName, readAlias, withAlias, type Aliases } from "./aliases";

interface Props {
  ctx: ExtensionContext;
  aliases: Saved<Aliases>;
}

function EmojiPicture({ emoji }: { emoji: PickableEmoji }) {
  const src = emoji.type === "custom" ? emojiUrl(emoji.id, { animated: emoji.animated, size: 48 }) : emojiUrl(emoji.surrogates);
  return <img className="favorite-emoji-first-picture" src={src} alt="" />;
}

function useSave({ ctx, aliases }: Props) {
  return (alias: string, key?: string) => aliases.set(withAlias(aliases.get(), alias, key))
    .catch(() => ctx.ui.toast("The alias was not saved.", { kind: "error" }));
}

function EmojiChoice({ data, chosen, choose }: Pick<ExtensionContext, "data"> & { chosen?: PickableEmoji; choose(emoji: PickableEmoji): void }) {
  const [query, setQuery] = useState("");
  const found = useMemo(() => {
    const name = query.replaceAll(":", "").trim();
    return name ? data.searchEmojis(name, 8) : [];
  }, [data, query]);
  return <>
    <TextInput label="Emoji" placeholder="Search by name" value={query} onChange={setQuery} />
    {found.length > 0 && <div className="favorite-emoji-first-choices" role="group" aria-label="Matching emoji">
      {found.map((emoji) => <button key={emojiKey(emoji)} type="button" title={`:${emojiName(emoji)}:`} aria-label={emojiName(emoji)}
        aria-pressed={!!chosen && emojiKey(chosen) === emojiKey(emoji)} onClick={() => choose(emoji)}><EmojiPicture emoji={emoji} /></button>)}
    </div>}
  </>;
}

function AliasForm({ emoji, done, ...props }: Props & { emoji?: PickableEmoji; done?(): void }) {
  const [chosen, setChosen] = useState(emoji);
  const [text, setText] = useState("");
  const save = useSave(props);
  const existing = props.aliases.use();
  const alias = readAlias(text);
  const taken = !!alias && Object.hasOwn(existing, alias);
  const error = text.trim().length > 1 && !alias ? "Use 2 to 32 letters, digits or underscores." : undefined;
  function submit() {
    if (!alias || !chosen) return;
    void save(alias, emojiKey(chosen));
    setText("");
    done?.();
  }
  return <form className="favorite-emoji-first-form" onSubmit={(event) => { event.preventDefault(); submit(); }}>
    {!emoji && <EmojiChoice data={props.ctx.data} chosen={chosen} choose={setChosen} />}
    <TextInput fullWidth autoFocus={!!emoji} label="Alias" value={text} onChange={setText} error={error}
      helperText={taken ? "This alias exists already. Saving gives it the new emoji." : undefined} />
    <Button type="submit" disabled={!alias || !chosen}>{taken ? "Replace Alias" : "Add Alias"}</Button>
  </form>;
}

export function AliasModal({ close, ...props }: Props & { emoji: PickableEmoji; close(): void }) {
  return <Modal size="small" title={`Alias for :${emojiName(props.emoji)}:`} onClose={close}><AliasForm {...props} done={close} /></Modal>;
}

function AliasRow({ alias, emojiId, ...props }: Props & { alias: string; emojiId: string }) {
  const save = useSave(props);
  const emoji = useData((data) => data.getEmoji(emojiId));
  return <li className="favorite-emoji-first-row">
    {emoji ? <EmojiPicture emoji={emoji} /> : <span className="favorite-emoji-first-picture" />}
    <div className="favorite-emoji-first-text">
      <Text variant="body-md/medium">:{alias}:</Text>
      <Text variant="body-xs/normal" color="text-muted">{emoji ? emojiName(emoji) : "This emoji is not available"}</Text>
    </div>
    <Button size="small" variant="icon-only" icon={XSmallIcon} aria-label={`Remove ${alias}`} onClick={() => void save(alias)} />
  </li>;
}

export function AliasPage(props: Props) {
  const entries = Object.entries(props.aliases.use()).sort(([a], [b]) => a.localeCompare(b));
  return <div className="favorite-emoji-first-page">
    <FormSection title="New alias"><AliasForm {...props} /></FormSection>
    <FormSection title="Your aliases">
      {entries.length ? <ul className="favorite-emoji-first-list">{entries.map(([alias, key]) => <AliasRow key={alias} {...props} alias={alias} emojiId={key} />)}</ul>
        : <EmptyState>No aliases yet</EmptyState>}
    </FormSection>
  </div>;
}
