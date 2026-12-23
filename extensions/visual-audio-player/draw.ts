export interface Look {
  bars: boolean;
  wave: boolean;
  barColor: string;
  waveColor: string;
  gradient: boolean;
}

export const BARS = 64;
const LOWEST = 40, HIGHEST = 16_000;

export function hexColor(value: unknown, fallback: string): string {
  const short = /^#?([\da-f])([\da-f])([\da-f])$/i.exec(String(value).trim());
  if (short) return `#${short.slice(1).map((digit) => digit + digit).join("")}`.toLowerCase();
  const full = /^#?([\da-f]{6})$/i.exec(String(value).trim());
  return full ? `#${full[1].toLowerCase()}` : fallback;
}

export function lighter(hex: string, amount: number): string {
  const channels = [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
  return `rgb(${channels.map((value) => Math.round(value + (255 - value) * amount)).join(", ")})`;
}

export function barLevels(frequencies: Uint8Array, sampleRate: number, count = BARS): number[] {
  const width = sampleRate / 2 / frequencies.length;
  const bin = (step: number) => Math.min(frequencies.length - 1, Math.floor(LOWEST * (HIGHEST / LOWEST) ** (step / count) / width));
  return Array.from({ length: count }, (_, i) => {
    const from = bin(i), to = Math.max(from + 1, bin(i + 1));
    return Math.max(...frequencies.subarray(from, to)) / 255;
  });
}

function paint(canvas: CanvasRenderingContext2D, width: number, color: string, gradient: boolean) {
  if (!gradient) return color;
  const fill = canvas.createLinearGradient(0, 0, width, 0);
  fill.addColorStop(0, color);
  fill.addColorStop(1, lighter(color, 0.6));
  return fill;
}

export function draw(canvas: CanvasRenderingContext2D, width: number, height: number, look: Look, levels: number[], samples: Uint8Array) {
  canvas.clearRect(0, 0, width, height);
  if (look.bars) {
    canvas.fillStyle = paint(canvas, width, look.barColor, look.gradient);
    const step = width / levels.length;
    levels.forEach((level, i) => canvas.fillRect(i * step, height * (1 - level), Math.max(1, step - 2), height * level));
  }
  if (!look.wave) return;
  canvas.strokeStyle = paint(canvas, width, look.waveColor, look.gradient);
  canvas.lineWidth = 2;
  canvas.beginPath();
  samples.forEach((sample, i) => canvas.lineTo(i / (samples.length - 1) * width, height * (1 - sample / 255)));
  canvas.stroke();
}
