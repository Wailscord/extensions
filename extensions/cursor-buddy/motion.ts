export interface Point {
  x: number;
  y: number;
}

export interface Step extends Point {
  moving: boolean;
  dx: number;
  dy: number;
}

export function follow(from: Point, to: Point, pixels: number, gap: number, bounds: { width: number; height: number; size: number }): Step {
  const dx = to.x - from.x, dy = to.y - from.y, distance = Math.hypot(dx, dy);
  if (distance <= gap || distance === 0) return { ...from, moving: false, dx: 0, dy: 0 };
  const way = Math.min(pixels, distance - gap), half = bounds.size / 2;
  const inside = (value: number, limit: number) => Math.min(Math.max(half, value), Math.max(half, limit - half));
  return { x: inside(from.x + dx / distance * way, bounds.width), y: inside(from.y + dy / distance * way, bounds.height), moving: true, dx: dx / distance, dy: dy / distance };
}

type Cell = readonly [number, number];

const NEKO: Record<string, readonly Cell[]> = {
  idle: [[3, 3]], alert: [[7, 3]], tired: [[3, 2]], sleeping: [[2, 0], [2, 1]], scratch: [[5, 0], [6, 0], [7, 0]],
  N: [[1, 2], [1, 3]], NE: [[0, 2], [0, 3]], E: [[3, 0], [3, 1]], SE: [[5, 1], [5, 2]], S: [[6, 3], [7, 2]], SW: [[5, 3], [6, 1]], W: [[4, 2], [4, 3]], NW: [[1, 0], [1, 1]],
};

export class Neko {
  private frame = 0;
  private still = 0;
  private play?: { name: "sleeping" | "scratch"; left: number };

  constructor(private readonly random: () => number = Math.random) {}

  next({ moving, dx, dy }: Pick<Step, "moving" | "dx" | "dy">): Cell {
    this.frame++;
    if (moving) {
      const waking = this.still > 10;
      this.play = undefined;
      this.still = waking ? 8 : Math.max(0, Math.min(this.still, 8) - 1);
      if (this.still > 5) return NEKO.alert[0];
      const way = `${dy < -0.5 ? "N" : dy > 0.5 ? "S" : ""}${dx > 0.5 ? "E" : dx < -0.5 ? "W" : ""}` || "E";
      return this.pick(way);
    }
    this.still++;
    if (!this.play && this.still > 30 && this.random() < 0.02) this.play = this.random() < 0.6 ? { name: "sleeping", left: 200 } : { name: "scratch", left: 12 };
    if (!this.play) return NEKO.idle[0];
    if (--this.play.left <= 0) this.play = undefined;
    if (this.play?.name === "sleeping") return this.play.left > 192 ? NEKO.tired[0] : NEKO.sleeping[Math.floor(this.frame / 4) % 2];
    return this.play ? this.pick("scratch") : NEKO.idle[0];
  }

  private pick(name: string): Cell {
    const cells = NEKO[name];
    return cells[this.frame % cells.length];
  }
}
