const letter = (char: string, ...others: string[]) => [`regional_indicator_${char}`, ...others];

const variants: Readonly<Record<string, readonly string[]>> = {
  a: letter("a", "a"), b: letter("b", "b"), c: letter("c", "copyright"), d: letter("d"), e: letter("e", "email"), f: letter("f"), g: letter("g"),
  h: letter("h", "pisces", "hotel"), i: letter("i", "information_source"), j: letter("j"), k: letter("k"), l: letter("l"), m: letter("m", "m", "scorpius", "virgo"),
  n: letter("n"), o: letter("o", "o2", "o", "zero"), p: letter("p", "parking"), q: letter("q"), r: letter("r", "registered"),
  s: letter("s", "heavy_dollar_sign"), t: letter("t", "cross"), u: letter("u", "ophiuchus"), v: letter("v", "aries", "v"), w: letter("w"),
  x: letter("x", "x", "heavy_multiplication_x", "negative_squared_cross_mark"), y: letter("y"), z: letter("z", "zzz"),
  0: ["zero", "o"], 1: ["one", "first_place"], 2: ["two", "second_place"], 3: ["three", "third_place"], 4: ["four"], 5: ["five"], 6: ["six"], 7: ["seven"],
  8: ["eight", "8ball"], 9: ["nine"],
  "!": ["exclamation", "grey_exclamation"], "?": ["question", "grey_question"], "+": ["heavy_plus_sign"], "-": ["heavy_minus_sign"],
  "*": ["asterisk", "eight_spoked_asterisk"], "#": ["hash"], $: ["heavy_dollar_sign"],
};

const groups: Readonly<Record<string, string>> = {
  ab: "ab", abc: "abc", atm: "atm", back: "back", cl: "cl", cool: "cool", end: "end", free: "free", id: "id", new: "new", ng: "ng", ok: "ok", on: "on",
  soon: "soon", sos: "sos", tm: "tm", top: "top", up: "up", vs: "vs", wc: "wc", 10: "keycap_ten", 100: "100", "!!": "bangbang", "!?": "interrobang",
};

export const emojiNames: readonly string[] = [...new Set([...Object.values(variants).flat(), ...Object.values(groups)])];

export type Spelling = { names: string[] } | { problem: string };

interface Step { name: string; length: number; cost: number }

export const plainText = (text: string) => text.normalize("NFD").replaceAll(/[\p{M}\s]/gu, "").toLowerCase();

function stepsAt(text: string, at: number, taken: ReadonlySet<string>): Step[] {
  const steps = (variants[text[at]] ?? []).map((name, cost) => ({ name, length: 1, cost }));
  for (const [word, name] of Object.entries(groups)) if (text.startsWith(word, at)) steps.push({ name, length: word.length, cost: 10 });
  return steps.filter(({ name }) => !taken.has(name));
}

function cheapest(steps: readonly Step[][]): string[] | undefined {
  const last = new Map<string, number>();
  steps.forEach((options, at) => options.forEach(({ name }) => last.set(name, at)));
  const known = new Map<string, { names: string[]; cost: number } | undefined>();
  function rest(at: number, used: readonly string[]): { names: string[]; cost: number } | undefined {
    if (at === steps.length) return { names: [], cost: 0 };
    const contested = used.filter((name) => (last.get(name) ?? -1) >= at).sort(), key = `${at}:${contested}`;
    if (known.has(key)) return known.get(key);
    let best: { names: string[]; cost: number } | undefined;
    for (const { name, length, cost } of steps[at]) {
      if (contested.includes(name)) continue;
      const next = rest(at + length, [...contested, name]);
      if (next && (!best || next.cost + cost < best.cost)) best = { names: [name, ...next.names], cost: next.cost + cost };
    }
    known.set(key, best);
    return best;
  }
  return rest(0, [])?.names;
}

export function spell(input: string, taken: ReadonlySet<string>, room: number): Spelling {
  const text = plainText(input);
  const unknown = [...text].find((char) => !Object.hasOwn(variants, char));
  if (unknown) return { problem: `There is no emoji for "${unknown}".` };
  if (text.length > 40) return { problem: "This text is too long." };
  const names = cheapest([...text].map((_, at) => stepsAt(text, at, taken)));
  if (!names) {
    for (const char of new Set(text)) {
      const free = variants[char].filter((name) => !taken.has(name)).length;
      if (text.split(char).length - 1 > free) {
        return { problem: free ? `You can use "${char}" only ${free === 1 ? "once" : `${free} times`} here.` : `This message already has every emoji for "${char}".` };
      }
    }
    return { problem: "This text needs the same emoji twice." };
  }
  if (names.length > room) return { problem: room > 0 ? `This message has room for ${room} more reactions, but the text needs ${names.length}.` : "This message has no room for more reactions." };
  return { names };
}
