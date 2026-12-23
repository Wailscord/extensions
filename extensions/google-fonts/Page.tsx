import { useEffect, useState, useSyncExternalStore } from "react";
import { Button, Checkbox, EmptyState, SearchBar, Spinner, Text } from "@wailscord/api";
import { stack, stylesheet, type Font } from "./fonts";
import type { FontManager } from "./manager";

const SAMPLE = "The quick brown fox jumps over the lazy dog";
const SHOWN = 24;

function Card({ font, selected, onSelect }: { font: Font; selected: boolean; onSelect: () => void }) {
  return <button type="button" className="google-fonts-card" aria-pressed={selected} onClick={onSelect}>
    <link rel="stylesheet" href={stylesheet({ family: font.family, weights: [] }, SAMPLE + font.family)} />
    <span className="google-fonts-name" style={{ fontFamily: stack(font) }}>{font.family}</span>
    <span className="google-fonts-sample" style={{ fontFamily: stack(font) }}>{SAMPLE}</span>
    <Text tag="span" variant="body-xs/normal" color="text-muted">{font.category}</Text>
  </button>;
}

function useResults(manager: FontManager, query: string) {
  const [results, setResults] = useState<Font[]>();
  const [error, setError] = useState("");
  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      manager.search(query, SHOWN).then((found) => { if (current) { setResults(found); setError(""); } },
        (reason: unknown) => { if (current) setError(reason instanceof Error ? reason.message : String(reason)); });
    }, 250);
    return () => { current = false; clearTimeout(timer); };
  }, [manager, query]);
  return { results, error };
}

export function Page({ manager }: { manager: FontManager }) {
  const { font, code } = useSyncExternalStore(manager.subscribe, manager.get);
  const [query, setQuery] = useState("");
  const { results, error } = useResults(manager, query);
  return <div className="google-fonts">
    <Text variant="body-md/normal">Pick a font for the whole client. Your device loads it from Google.</Text>
    <div className="google-fonts-current">
      <Text variant="body-md/semibold">{font ? font.family : "Standard font"}</Text>
      {font && <Button size="small" variant="secondary" onClick={() => void manager.save({ font: undefined })}>Reset</Button>}
    </div>
    <Checkbox checked={code} onChange={(value) => void manager.save({ code: value })}>Use it for code too</Checkbox>
    <SearchBar query={query} onChange={setQuery} placeholder="Search fonts" aria-label="Search fonts" />
    {error && <Text role="alert" color="text-feedback-critical">{error}</Text>}
    {!results && !error && <Spinner />}
    {results?.length === 0 && <EmptyState title="No fonts found">Try another name.</EmptyState>}
    <div className="google-fonts-grid">
      {results?.map((found) => <Card key={found.family} font={found} selected={found.family === font?.family} onSelect={() => void manager.save({ font: found })} />)}
    </div>
  </div>;
}
