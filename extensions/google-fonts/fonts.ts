export interface Font {
  family: string;
  category: string;
  popularity: number;
  weights: number[];
}

interface Metadata {
  familyMetadataList: { family: string; category: string; popularity: number; fonts: Record<string, unknown>; axes: { tag: string; min: number; max: number }[] }[];
}

const WANTED = [400, 500, 600, 700];
const GENERIC: Record<string, string> = { Serif: "serif", Monospace: "monospace", Handwriting: "cursive" };

export function parseMetadata(text: string): Font[] {
  const { familyMetadataList } = JSON.parse(text.slice(text.indexOf("{"))) as Metadata;
  return familyMetadataList.map(({ family, category, popularity, fonts, axes }) => {
    const range = axes.find(({ tag }) => tag === "wght");
    const has = (weight: number) => range ? weight >= range.min && weight <= range.max : String(weight) in fonts;
    return { family, category, popularity, weights: WANTED.filter(has) };
  }).sort((a, b) => a.popularity - b.popularity);
}

export function searchFonts(fonts: Font[], query: string, limit: number): Font[] {
  const text = query.trim().toLowerCase();
  const starts = fonts.filter(({ family }) => family.toLowerCase().startsWith(text));
  const contains = fonts.filter(({ family }) => !family.toLowerCase().startsWith(text) && family.toLowerCase().includes(text));
  return [...starts, ...contains].slice(0, limit);
}

export function stylesheet({ family, weights }: Pick<Font, "family" | "weights">, text?: string): string {
  const url = new URL("https://fonts.googleapis.com/css2");
  url.searchParams.set("family", weights.length ? `${family}:wght@${weights.join(";")}` : family);
  url.searchParams.set("display", "swap");
  if (text) url.searchParams.set("text", text);
  return url.href;
}

export const stack = ({ family, category }: Pick<Font, "family" | "category">) => `${JSON.stringify(family)}, ${GENERIC[category] ?? "sans-serif"}`;
