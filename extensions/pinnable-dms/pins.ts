export interface Category {
  id: string;
  name: string;
  channels: string[];
}

export const DEFAULT_NAME = "Pinned";

const without = (categories: Category[], channelId: string) => categories.map((category) => ({ ...category, channels: category.channels.filter((id) => id !== channelId) }));

export const categoryOf = (categories: Category[], channelId: string) => categories.find(({ channels }) => channels.includes(channelId));

export function pin(categories: Category[], channelId: string, categoryId?: string): Category[] {
  const list = categories.length ? without(categories, channelId) : [{ id: "pinned", name: DEFAULT_NAME, channels: [] }];
  const target = categoryId ?? list[0]?.id;
  if (!list.some(({ id }) => id === target)) throw new Error("Unknown category");
  return list.map((category) => category.id === target ? { ...category, channels: [...category.channels, channelId] } : category);
}

export const unpin = without;

export function swap<T>(list: T[], from: number, to: number): T[] {
  const a = list[from], b = list[to];
  return a === undefined || b === undefined ? list : list.map((entry, index) => index === from ? b : index === to ? a : entry);
}

export function move(categories: Category[], channelId: string, by: number): Category[] {
  return categories.map((category) => {
    const index = category.channels.indexOf(channelId);
    return index < 0 ? category : { ...category, channels: swap(category.channels, index, index + by) };
  });
}

export function addCategory(categories: Category[], name: string): Category[] {
  const label = name.trim();
  if (!label) throw new Error("The category needs a name");
  return [...categories, { id: crypto.randomUUID(), name: label, channels: [] }];
}
