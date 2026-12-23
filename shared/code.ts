const code = /(?<![\\`])(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)/g;

export function changeOutsideCode(text: string, change: (part: string) => string): string {
  let changed = "", end = 0;
  for (const block of text.matchAll(code)) {
    changed += change(text.slice(end, block.index)) + block[0];
    end = block.index + block[0].length;
  }
  return changed + change(text.slice(end));
}
