export interface Entry {
  path: string;
  dir?: boolean;
  size?: number;
}

export interface Listing {
  entries: Entry[];
  total: number;
  bomb?: boolean;
  warning?: string;
}

export interface Node extends Entry {
  name: string;
  children: Node[];
}

const ARCHIVE = /\.(?:zip|rar|7z|tar|t?gz|t?bz2?|t?xz|t?zst|jar|apk)$/i;
const FIRST_LEVELS = 5;
const PICTURES: Record<string, string> = { png: "png", jpg: "jpeg", jpeg: "jpeg", gif: "gif", webp: "webp", avif: "avif", bmp: "bmp", svg: "svg+xml", ico: "x-icon" };

export const isArchive = (name: string) => ARCHIVE.test(name);
export const baseName = (path: string) => path.slice(path.lastIndexOf("/") + 1);
export const extension = (path: string) => /\.([^./]+)$/.exec(path)?.[1].toLowerCase() ?? "";

export function pictureType(path: string): string | undefined {
  const name = extension(path), type = Object.hasOwn(PICTURES, name) && PICTURES[name];
  return type ? `image/${type}` : undefined;
}

const order = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });

function sort(nodes: Node[]) {
  nodes.sort((a, b) => Number(!!b.dir) - Number(!!a.dir) || order.compare(a.name, b.name));
  for (const node of nodes) sort(node.children);
}

export function buildTree(entries: Entry[]): Node[] {
  const root: Node[] = [], folders = new Map<string, Node>();
  const folder = (path: string): Node[] => {
    if (!path) return root;
    let node = folders.get(path);
    if (!node) {
      node = { name: baseName(path), path, dir: true, children: [] };
      folders.set(path, node);
      folder(path.slice(0, Math.max(0, path.lastIndexOf("/")))).push(node);
    }
    return node.children;
  };
  for (const entry of entries) {
    if (entry.dir) folder(entry.path);
    else folder(entry.path.slice(0, Math.max(0, entry.path.lastIndexOf("/")))).push({ ...entry, name: baseName(entry.path), children: [] });
  }
  sort(root);
  return root;
}

export function firstOpen(nodes: Node[]): string[] {
  const open: string[] = [];
  for (let level = nodes; open.length < FIRST_LEVELS && level.length === 1 && level[0].dir; level = level[0].children) open.push(level[0].path);
  return open;
}

export function readText(bytes: Uint8Array): string | undefined {
  if (bytes.includes(0)) return;
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); }
  catch { return undefined; }
}

export function formatSize(bytes: number): string {
  const units = ["bytes", "KB", "MB", "GB"];
  let value = bytes, unit = 0;
  while (value >= 1000 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${unit ? value.toFixed(value < 10 ? 1 : 0) : value} ${units[unit]}`;
}

export function sentence(text: string): string {
  return `${text.charAt(0).toUpperCase()}${text.slice(1).replace(/\.$/, "")}.`;
}
