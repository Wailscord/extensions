const PALETTE: Record<string, string> = {
  k: "#1b1b24", w: "#f7f7ff", g: "#c9cbe6", p: "#ff8fb2", l: "#7ee081", d: "#3fae5a", y: "#ffd34d", o: "#f09a26", b: "#bfe6ff",
};

const ghost = [
  "....kkkkkk....", "..kkwwwwwwkk..", ".kwwwwwwwwwwk.", ".kwwwwwwwwwwk.", "kwwkkwwwkkwwwk", "kwwkkwwwkkwwwk", "kwwwwwwwwwwwwk",
  "kwppwwkkwwppwk", "kwwwwwwwwwwwwk", "kwwwwwwwwwwwwk", "kwwwwwwwwwwwgk",
];
const slime = [
  "..............", ".....kkkk.....", "...kkllllkk...", "..kllllllllk..", ".kllwlllllllk.", ".klwlllllllllk", "kllllkllkllldk", "kllllkllkllldk",
  "kllllllllllldk", "kdlllllllllddk", ".kkddddddddkk.",
];
const bee = [
  "...kkkkkkkk...", "..kkyykkyyyyk.", "kkkkyykkyykyyk", "kkkkyykkyykyyk", "..kkyykkyyyyk.", "...kkkkkkkk...",
];

const pad = (rows: string[], width: number) => rows.map((row) => row.padEnd(width, ".").slice(0, width));

const frames: Record<string, string[][]> = {
  ghost: [[...ghost, "kwwkgwwkgwwkgk", ".kk.kkk.kkk.k."], [...ghost, "kgwwkgwwkgwwkk", "k.kkk.kkk.kk.."]],
  slime: [[...slime], ["..............", ...slime.slice(0, 5), ...slime.slice(6)]],
  bee: [["....bbb.......", "...bbbbb......", "....bbbb......", ...bee], ["..............", "..............", "...bbbbbb.....", ...bee]],
};

export const PIXEL_SPRITES = Object.keys(frames);

function draw(canvas: HTMLCanvasElement, sheet: string[][], width: number, height: number) {
  canvas.width = width * sheet.length;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return;
  sheet.forEach((rows, frame) => pad(rows, width).forEach((row, y) => [...row].forEach((key, x) => {
    if (key === ".") return;
    context.fillStyle = PALETTE[key];
    context.fillRect(frame * width + x, y + height - rows.length, 1, 1);
  })));
}

export function pixelSheet(name: string): { url: string; frames: number } {
  const sheet = frames[name] ?? frames.ghost;
  const height = Math.max(...sheet.map((rows) => rows.length)), canvas = document.createElement("canvas");
  draw(canvas, sheet, 14, height);
  return { url: canvas.toDataURL(), frames: sheet.length };
}
