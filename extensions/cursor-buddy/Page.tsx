import { useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { Button, FormItem, Scroller, SearchBar, Select, Slider, Switch, TabBar, Text, TextInput, emojiUrl, stickerUrl, useData, type ExtensionContext } from "@wailscord/api";
import { ANIMATIONS, LIMITS, MOTIONS, PRESETS, describe, type Buddy, type Config, type Preset } from "./config";
import type { BuddyManager } from "./manager";

const MAX_PICTURE = 2 << 20;
const SHOWN = 200;
const options = <K extends string>(labels: Record<K, string>) => (Object.keys(labels) as K[]).map((value) => ({ value, label: labels[value] }));

interface PickerProps {
  config: Config;
  choose(buddy: Buddy): void;
}

function Choice({ label, selected, onClick, children }: { label: string; selected: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" className="cursor-buddy-choice" title={label} aria-label={label} aria-pressed={selected} onClick={onClick}>{children}</button>;
}

function Presets({ config: { buddy }, choose }: PickerProps) {
  return <div className="cursor-buddy-choices cursor-buddy-presets">
    {options(PRESETS).map(({ value, label }) => <Choice key={value} label={label} selected={buddy.kind === "preset" && buddy.preset === value}
      onClick={() => choose({ kind: "preset", preset: value satisfies Preset })}>{label}</Choice>)}
  </div>;
}

function Expressions({ kind, config: { buddy }, choose }: PickerProps & { kind: "emoji" | "sticker" }) {
  const [query, setQuery] = useState("");
  const [text, setText] = useState(buddy.kind === "emoji" ? buddy.text : "");
  const guilds = useData((data) => data.getGuilds().map(({ id }) => id));
  const all = useData((data) => guilds.flatMap((id): unknown[] => kind === "emoji" ? data.getEmojis(id) : data.getStickers(id)));
  const found = useMemo(() => (all as { id: string; name: string; animated?: boolean; format_type?: number }[])
    .filter(({ id, name, format_type }) => id && format_type !== 3 && name.toLowerCase().includes(query.toLowerCase())).slice(0, SHOWN), [all, query]);
  const address = ({ id, animated, format_type }: (typeof found)[number]) => kind === "emoji" ? emojiUrl(id, { animated, size: 96 }) : stickerUrl({ id, format_type: format_type ?? 1 }, 160);
  return <>
    {kind === "emoji" && <div className="cursor-buddy-row">
      <TextInput label="Any emoji or short text" value={text} maxLength={16} onChange={setText} />
      <Button size="medium" disabled={!text.trim()} onClick={() => choose({ kind: "emoji", text: text.trim() })}>Use</Button>
    </div>}
    <SearchBar query={query} onChange={setQuery} placeholder={kind === "emoji" ? "Search server emojis" : "Search server stickers"} />
    <Scroller type="thin" className="cursor-buddy-choices">
      {found.map((item) => <Choice key={item.id} label={item.name} selected={buddy.kind === "picture" && buddy.url === address(item)}
        onClick={() => choose({ kind: "picture", url: address(item), name: item.name })}><img src={address(item)} alt="" loading="lazy" /></Choice>)}
    </Scroller>
    {found.length === 0 && <Text color="text-muted">Nothing found</Text>}
  </>;
}

function Custom({ config: { buddy }, choose, ui }: PickerProps & Pick<ExtensionContext, "ui">) {
  const [url, setUrl] = useState("");
  const frames = buddy.kind === "picture" ? buddy.frames ?? 1 : 1;
  const read = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_PICTURE) return ui.toast("The picture can have up to 2 MB", { kind: "error" });
    const reader = new FileReader();
    reader.onload = () => choose({ kind: "picture", url: String(reader.result), name: file.name });
    reader.readAsDataURL(file);
  };
  return <>
    <div className="cursor-buddy-row">
      <TextInput label="Address of a picture" placeholder="https://" value={url} onChange={setUrl} />
      <Button size="medium" disabled={!URL.canParse(url)} onClick={() => choose({ kind: "picture", url, name: "Picture" })}>Use</Button>
    </div>
    <FormItem title="Or choose a file"><input type="file" accept="image/*" aria-label="Choose a picture" onChange={(event) => read(event.target.files?.[0])} /></FormItem>
    {buddy.kind === "picture" && <TextInput label="Frames" description="If the picture is a sprite sheet with frames side by side, enter how many it has." type="number" min={1} max={64}
      value={String(frames)} onChange={(value) => choose({ ...buddy, frames: Math.min(64, Math.max(1, Number(value) || 1)) })} />}
  </>;
}

const TABS = [{ id: "preset", label: "Sprites" }, { id: "emoji", label: "Emoji" }, { id: "sticker", label: "Stickers" }, { id: "custom", label: "Own Picture" }];

export function Page({ manager, ui }: { manager: BuddyManager } & Pick<ExtensionContext, "ui">) {
  const config = useSyncExternalStore(manager.subscribe, manager.get);
  const [tab, setTab] = useState("preset");
  const save = (change: Partial<Config>) => void manager.save(change);
  const picker = { config, choose: (buddy: Buddy) => save({ buddy }) };
  const slider = (key: keyof typeof LIMITS, title: string) => <FormItem title={`${title}: ${config[key]}`}>
    <Slider aria-label={title} min={LIMITS[key][0]} max={LIMITS[key][1]} value={config[key]} onChange={(value) => save({ [key]: value })} />
  </FormItem>;
  return <div className="cursor-buddy-page">
    <div className="cursor-buddy-toggle">
      <Text variant="body-md/semibold">Show {describe(config)}</Text>
      <Switch aria-label="Show the buddy" checked={config.enabled} onChange={(enabled) => save({ enabled })} />
    </div>
    <TabBar items={TABS} selected={tab} onSelect={setTab} />
    {tab === "preset" && <Presets {...picker} />}
    {tab === "emoji" && <Expressions key="emoji" kind="emoji" {...picker} />}
    {tab === "sticker" && <Expressions key="sticker" kind="sticker" {...picker} />}
    {tab === "custom" && <Custom {...picker} ui={ui} />}
    <FormItem title="Movement"><Select fullWidth aria-label="Movement" value={config.motion} options={options(MOTIONS)} onChange={(motion) => save({ motion })} /></FormItem>
    <FormItem title="Animation"><Select fullWidth aria-label="Animation" value={config.animation} options={options(ANIMATIONS)} onChange={(animation) => save({ animation })} /></FormItem>
    {slider("size", "Size")}
    {config.motion === "follow" && slider("speed", "Speed")}
    {config.motion !== "corner" && slider("distance", "Distance from the cursor")}
  </div>;
}
