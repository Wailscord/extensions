import { background, delayOf, fitted, type Fill, type Loop } from "./loop";
import { place, type Color, type Mesh, type Placement } from "./raster";
import { camera, textureOf } from "./scene";
import { box, flat, join, sheet } from "./shapes3d";

export interface SpongecubeOptions {
  speed: number;
  size: number;
  fill: Fill;
}

export const SPONGECUBE: SpongecubeOptions = { speed: 10, size: 256, fill: "#000000" };
export const SPONGECUBE_FRAMES = 40;

const CARDBOARD: Color = [184, 184, 174];
const SWING: Placement[] = [{ x: 0.1, z: 0.3, turnY: -52 }, { x: 0.07, z: 0.2, turnY: -34 }, { x: 0.03, z: 0.1, turnY: -17 }, { x: 0.01, z: 0.03, turnY: -6 }];
const FALL: Placement[] = [
  { x: 0.05, y: -1.02, turnX: 48, turnY: 28, turnZ: 38 }, { x: -0.04, y: -0.62, turnX: 6, turnY: 88, turnZ: -17 },
  { x: -0.02, y: -0.72, turnX: 4, turnY: 48, turnZ: 3 }, { x: 0.08, y: -0.2, turnX: 16, turnY: 12, turnZ: -9 },
  { x: 0.05, y: -0.06, turnX: 3, turnY: 5, turnZ: 5 }, { x: 0.05, y: -0.06, turnX: 3, turnY: 5, turnZ: 5 }, { x: 0.05, y: -0.06, turnX: 3, turnY: 5, turnZ: 5 },
];
const SPIN: Placement[] = [
  { turnY: 14, scale: 0.94 }, { turnY: 87, scale: 0.8 }, { turnY: -8, scale: 0.58 }, { turnY: 88, scale: 0.62 }, { turnY: -24, scale: 0.74 },
];
const FLIGHT = [0.12, 0.4, 0.58, 0.76, 0.94];
const SPLIT = [0.04, 0.17, 0.5, 0.87];
const SLIDE = [0.91, 0.55, 0.26, 0.07];

function dice(seed: number) {
  let state = seed;
  return () => {
    state = state * 16807 % 2147483647;
    return state / 2147483647;
  };
}

interface Shard {
  mesh: Mesh;
  x: number;
  y: number;
  z: number;
  turn: [number, number, number];
}

function shatter(halfWidth: number, halfHeight: number, cells = 7): Shard[] {
  const next = dice(7), jitter = () => (next() - 0.5) * 0.7 / cells;
  const grid = Array.from({ length: cells + 1 }, (_, row) => Array.from({ length: cells + 1 }, (_, column) => ({
    u: column / cells + (column % cells ? jitter() : 0), v: row / cells + (row % cells ? jitter() : 0),
  })));
  const shards: Shard[] = [];
  for (let row = 0; row < cells; row++) for (let column = 0; column < cells; column++) {
    const a = grid[row][column], b = grid[row][column + 1], c = grid[row + 1][column + 1], d = grid[row + 1][column];
    for (const corners of [[a, b, c], [a, c, d]]) {
      const x = corners.reduce((sum, { u }) => sum + (u - 0.5) * 2 * halfWidth, 0) / 3, y = corners.reduce((sum, { v }) => sum + (v - 0.5) * 2 * halfHeight, 0) / 3;
      shards.push({
        mesh: flat(corners.map(({ u, v }) => [(u - 0.5) * 2 * halfWidth - x, (v - 0.5) * 2 * halfHeight - y, 0, u, v])),
        x, y, z: 0.3 + next() * 1.6, turn: [next() * 540 - 270, next() * 540 - 270, next() * 300 - 150],
      });
    }
  }
  return shards;
}

const flying = (shards: Shard[], part: number) => shards.map(({ mesh, x, y, z, turn }) => place(mesh, {
  x: x * (1 + part * 0.9), y: y * (1 + part * 0.7) + part * part * 0.35, z: 0.02 + z * part, scale: 1 - part * 0.45,
  turnX: turn[0] * part, turnY: turn[1] * part, turnZ: turn[2] * part,
}));

function mirrored(mesh: Mesh, floor: number): Mesh {
  return { ...mesh, dim: 0.28, vertices: mesh.vertices.map((vertex) => ({ ...vertex, y: 2 * floor - vertex.y })) };
}

export function storyboard(halfWidth: number, halfHeight: number) {
  const [w, h] = [halfWidth, halfHeight], whole = sheet(-w, -h, w, h), shards = shatter(w, h);
  const { front, back, ...sides } = box(w, h, w), covers = join(front, back), cardboard = { ...join(...Object.values(sides)), tint: CARDBOARD, lit: true };
  const cube = (at: Placement) => [place(covers, at), place(cardboard, at)];
  const small = 0.4, floor = h * small - 0.02;
  return (frame: number): Mesh[] => {
    if (frame < 4) return [place(whole, SWING[frame])];
    if (frame === 8) return [place(whole, { y: -h * 0.72, z: 0.05, turnZ: -4, turnX: -14 })];
    if (frame === 9) return [];
    if (frame >= 10 && frame < 17) {
      const at = FALL[frame - 10], parts = cube({ ...at, y: (at.y ?? 0) * h, scale: small });
      return [...parts, ...parts.map((part) => mirrored(part, floor))];
    }
    if (frame >= 18 && frame < 23) return [place(whole, { z: -0.1, ...SPIN[frame - 18] }), ...flying(shards, FLIGHT[frame - 18])];
    if (frame >= 24 && frame < 28) {
      const move = SPLIT[frame - 24] * 2 * h;
      return [place(sheet(-w, -h, 0, h, [0, 0, 0.5, 1]), { y: -move }), place(sheet(0, -h, w, h, [0.5, 0, 1, 1]), { y: move })];
    }
    if (frame >= 28 && frame < 32) {
      const move = SLIDE[frame - 28] * 2 * w;
      return [place(sheet(-w, -h, w, 0, [0, 0, 1, 0.5]), { x: -move }), place(sheet(-w, 0, w, h, [0, 0.5, 1, 1]), { x: move })];
    }
    if (frame === 33) return [place(whole, { scale: 0.7 })];
    if (frame === 34) return [place(whole, { scale: 0.3 }), place(whole, { scale: 0.3, x: w * 1.12 })];
    if (frame === 35) return [place(whole, { scale: 0.3, x: w * 0.6 })];
    if (frame === 36) return [place(whole, { scale: 0.34 })];
    return [whole];
  };
}

export const spongecube: Loop<SpongecubeOptions> = {
  suffix: "spongecube",
  size: ({ size }, { width, height }) => fitted(width, height, size),
  frames: () => SPONGECUBE_FRAMES,
  delay: ({ speed }) => delayOf(speed),
  painter(picture, size, { fill }, chat) {
    const longest = Math.max(size.width, size.height), scene = storyboard(size.width / longest, size.height / longest);
    const show = camera(size, textureOf(picture, longest, false));
    return (context, frame) => {
      background(context, size, fill, chat);
      show(context, scene(frame));
    };
  },
};
