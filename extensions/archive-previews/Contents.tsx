import { useEffect, useMemo, useState } from "react";
import { Spinner, Text } from "@wailscord/api";
import { ChevronSmallDownIcon, ChevronSmallRightIcon, DownloadIcon, FileIcon, FolderIcon, ImageFileIcon, WarningIcon } from "@wailscord/api/icons";
import type { Client, Source } from "./client";
import { buildTree, firstOpen, formatSize, pictureType, sentence, type Listing, type Node } from "./tree";

const PAGE = 200;

export interface Actions {
  open(source: Source, path: string): Promise<void>;
  save(source: Source, path: string): Promise<void>;
}

interface TreeProps {
  source: Source;
  actions: Actions;
  locked: boolean;
}

function File({ node, level, source, actions, locked }: TreeProps & { node: Node; level: number }) {
  const [busy, setBusy] = useState(false);
  const Icon = pictureType(node.name) ? ImageFileIcon : FileIcon;
  const run = (action: Actions["open"]) => {
    setBusy(true);
    void action(source, node.path).finally(() => setBusy(false));
  };
  return <div className="archive-previews-row" style={{ paddingInlineStart: 8 + level * 16 }}>
    <button type="button" className="archive-previews-name" disabled={locked || busy} title={node.path} onClick={() => run(actions.open)}>
      <Icon size="xs" color="currentColor" /><span>{node.name}</span>
    </button>
    <Text tag="span" variant="body-xs/normal" color="text-muted">{node.size === undefined ? "" : formatSize(node.size)}</Text>
    <button type="button" className="archive-previews-save" aria-label={`Save ${node.name}`} disabled={locked || busy} onClick={() => run(actions.save)}><DownloadIcon size="xs" color="currentColor" /></button>
  </div>;
}

function Level({ nodes, level, open, toggle, ...props }: TreeProps & { nodes: Node[]; level: number; open: ReadonlySet<string>; toggle(path: string): void }) {
  const [shown, setShown] = useState(PAGE);
  return <>
    {nodes.slice(0, shown).map((node) => node.dir ? <div key={node.path} role="group" aria-label={node.name}>
      <button type="button" className="archive-previews-row archive-previews-name" aria-expanded={open.has(node.path)} style={{ paddingInlineStart: 8 + level * 16 }} onClick={() => toggle(node.path)}>
        {open.has(node.path) ? <ChevronSmallDownIcon size="xs" color="currentColor" /> : <ChevronSmallRightIcon size="xs" color="currentColor" />}
        <FolderIcon size="xs" color="currentColor" /><span>{node.name}</span>
      </button>
      {open.has(node.path) && <Level {...props} nodes={node.children} level={level + 1} open={open} toggle={toggle} />}
    </div> : <File key={node.path} {...props} node={node} level={level} />)}
    {nodes.length > shown && <button type="button" className="archive-previews-more" onClick={() => setShown(shown + PAGE)}>Show {Math.min(PAGE, nodes.length - shown)} more</button>}
  </>;
}

function Tree({ listing, ...props }: { listing: Listing; source: Source; actions: Actions }) {
  const nodes = useMemo(() => buildTree(listing.entries), [listing]);
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(firstOpen(nodes)));
  const files = listing.entries.filter(({ dir }) => !dir).length;
  const toggle = (path: string) => setOpen((before) => {
    const next = new Set(before);
    if (!next.delete(path)) next.add(path);
    return next;
  });
  return <>
    {listing.warning && <div role="alert" className={listing.bomb ? "archive-previews-warning archive-previews-bomb" : "archive-previews-warning"}>
      <WarningIcon size="sm" color="currentColor" />
      <Text variant="body-sm/medium">{sentence(listing.warning)}{listing.bomb && " Don't unpack it."}</Text>
    </div>}
    <Text variant="body-xs/normal" color="text-muted" className="archive-previews-summary">
      {files === 1 ? "1 file" : `${files} files`}{listing.warning ? "" : `, ${formatSize(listing.total)} unpacked`}
    </Text>
    <div className="archive-previews-tree">
      <Level {...props} locked={!!listing.bomb} nodes={nodes} level={0} open={open} toggle={toggle} />
    </div>
  </>;
}

export function Contents({ source, client, actions }: { source: Source; client: Client; actions: Actions }) {
  const [listing, setListing] = useState<Listing>();
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    client.list(source).then((found) => { if (live) setListing(found); }, (problem: Error) => { if (live) setError(problem.message); });
    return () => { live = false; };
  }, [client, source]);
  if (error) return <Text role="alert" variant="body-sm/normal" className="archive-previews-state">{error}</Text>;
  if (!listing) return <div className="archive-previews-state"><Spinner type="pulsingEllipsis" /></div>;
  if (!listing.entries.length) return <Text variant="body-sm/normal" className="archive-previews-state">This archive is empty.</Text>;
  return <Tree listing={listing} source={source} actions={actions} />;
}
