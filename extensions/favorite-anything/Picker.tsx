import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { Button, EmptyState, SearchBar, TabBar, Text, Tooltip, mediaUrl, type ExtensionContext, type PickerTabProps } from "@wailscord/api";
import { FileIcon, MusicIcon, PlayIcon, StarIcon } from "@wailscord/api/icons";
import type { Saved } from "../../shared/saved";
import { findFavorites, previewUrl, toggleFavorites, type Favorite, type Kind } from "./favorites";
import type { Links } from "./links";

interface Props extends PickerTabProps {
  ctx: ExtensionContext;
  favorites: Saved<Favorite[]>;
  links: Links;
}

const PAGE = 60;
const TABS = [{ id: "all", label: "All" }, { id: "image", label: "Pictures" }, { id: "video", label: "Videos" }, { id: "audio", label: "Audio" }, { id: "file", label: "Files" }];
const GONE = "This file is no longer available.";

function formatSize(bytes: number) {
  const units = ["B", "KB", "MB", "GB"];
  const step = Math.min(units.length - 1, Math.floor(Math.log2(Math.max(1, bytes)) / 10));
  return `${(bytes / 1024 ** step).toFixed(step > 1 ? 1 : 0)} ${units[step]}`;
}

function useFresh(links: Links, items: readonly Favorite[]) {
  const [failed, setFailed] = useState(false);
  const [, update] = useState(0);
  useEffect(() => {
    let live = true;
    links.resolve(items.map(({ url }) => url)).then(() => { if (live) { setFailed(false); update((count) => count + 1); } }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [links, items]);
  return failed;
}

function Tile({ item, fresh, pick, remove }: { item: Favorite; fresh: string | null | undefined; pick(event: MouseEvent): void; remove(): void }) {
  const [broken, setBroken] = useState(false);
  const picture = fresh && !broken ? previewUrl(item, fresh) : undefined;
  const Icon = item.kind === "audio" ? MusicIcon : FileIcon;
  return <li className="favorite-anything-tile">
    <button type="button" className="favorite-anything-send" aria-label={item.name} title={item.name} onClick={pick}>
      {picture ? <img src={mediaUrl(picture)} alt="" loading="lazy" draggable={false} onError={() => setBroken(true)} /> : <span className="favorite-anything-file">
        <Icon size="lg" />
        <Text tag="span" variant="body-sm/medium" lineClamp={2}>{item.name}</Text>
        <Text tag="span" variant="body-xs/normal" color="text-muted">{fresh === null ? "Not available" : item.size ? formatSize(item.size) : ""}</Text>
      </span>}
      {picture && item.kind === "video" && <span className="favorite-anything-play"><PlayIcon size="sm" /></span>}
    </button>
    <Tooltip text="Remove from Favorites">
      <button type="button" className="favorite-anything-remove" aria-label={`Remove ${item.name}`} onClick={remove}><StarIcon size="sm" /></button>
    </Tooltip>
  </li>;
}

export function Picker({ ctx, favorites, links, sendLink, insertLink }: Props) {
  const list = favorites.use();
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState("all");
  const [count, setCount] = useState(PAGE);
  const found = useMemo(() => findFavorites(list, query, tab === "all" ? undefined : tab as Kind), [list, query, tab]);
  const shown = useMemo(() => found.slice(0, count), [found, count]);
  const failed = useFresh(links, shown);

  async function pick({ url }: Favorite, insert: boolean) {
    try {
      const fresh = await links.get(url);
      (insert ? insertLink : sendLink)(fresh);
    } catch {
      ctx.ui.toast(links.peek(url) === null ? GONE : "The file could not be loaded.", { kind: "error" });
    }
  }
  const remove = (item: Favorite) => void favorites.set(toggleFavorites(list, [item])).catch(() => ctx.ui.toast("The change was not saved.", { kind: "error" }));
  return <>
    <div className="favorite-anything-header">
      <SearchBar query={query} onChange={setQuery} placeholder="Search favorites" aria-label="Search favorites" />
      <TabBar type="top-pill" items={TABS} selected={tab} onSelect={(id) => { setTab(id); setCount(PAGE); }} aria-label="Kind of file" />
    </div>
    <div className="favorite-anything-content">
      {failed && <Text role="alert" color="text-feedback-critical">Some previews could not be loaded.</Text>}
      {!found.length && (list.length ? <EmptyState title="Nothing found" />
        : <EmptyState title="No favorites yet">Point at a file in a chat and choose the star to keep it here.</EmptyState>)}
      <ul className="favorite-anything-grid">
        {shown.map((item) => <Tile key={item.url} item={item} fresh={links.peek(item.url)} pick={(event) => void pick(item, event.shiftKey)} remove={() => remove(item)} />)}
      </ul>
      {found.length > count && <Button variant="secondary" size="small" onClick={() => setCount(count + PAGE)}>Show More</Button>}
    </div>
  </>;
}
