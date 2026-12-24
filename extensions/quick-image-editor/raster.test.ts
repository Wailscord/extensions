import { expect, test } from "vitest";
import { clear, paint, place, surface, type Mesh, type Texture } from "./raster";
import { GEOMETRY, SPINS, turned } from "./geometry";
import { SHAPES, model, sheet } from "./shapes3d";
import { SPONGECUBE_FRAMES, storyboard } from "./spongecube";
import { squeeze } from "./spinning";

const SIZE = 40;
const picture: Texture = { width: 2, height: 2, data: new Uint8ClampedArray([250, 0, 0, 255, 0, 250, 0, 255, 0, 0, 250, 255, 250, 250, 0, 255]) };

function shoot(...meshes: Mesh[]) {
  const target = surface(SIZE, SIZE);
  for (const mesh of meshes) paint(target, mesh, picture);
  const at = (x: number, y: number) => [...target.color.subarray((y * SIZE + x) * 4, (y * SIZE + x) * 4 + 4)];
  return { target, at, covered: target.color.filter((value, i) => i % 4 === 3 && value === 255).length };
}

const whole = sheet(-1, -1, 1, 1);

test("a sheet in front of the camera shows the whole picture, and its back is mirrored", () => {
  const front = shoot(whole), back = shoot(place(whole, { turnY: 180 }));
  expect(front.covered).toBe(SIZE * SIZE);
  expect([front.at(2, 2), front.at(37, 2), front.at(2, 37)]).toEqual([[250, 0, 0, 255], [0, 250, 0, 255], [0, 0, 250, 255]]);
  expect([back.at(2, 2), back.at(37, 2)]).toEqual([[0, 250, 0, 255], [250, 0, 0, 255]]);
});

test("the nearer sheet wins in any order", () => {
  const near = { ...place(whole, { z: 0.5, scale: 0.4 }), tint: [9, 8, 7] as const };
  for (const order of [[whole, near], [near, whole]]) expect(shoot(...order).at(20, 20)).toEqual([9, 8, 7, 255]);
});

test("transparent parts of a picture stay open, and parts behind the camera are left out", () => {
  const hole = { ...picture, data: picture.data.map((value, i) => i === 3 ? 0 : value) }, target = surface(SIZE, SIZE);
  paint(target, whole, hole);
  expect([target.color[3], target.color[39 * 4 + 3]]).toEqual([0, 255]);
  clear(target);
  paint(target, place(whole, { z: 5 }), picture);
  expect(target.color.some(Boolean)).toBe(false);
});

test.each(SHAPES)("%s is closed, lit from outside and fits into the picture", (shape) => {
  const mesh = model(shape), edge = Array.from({ length: SIZE }, (_, i) => [[i, 0], [i, SIZE - 1], [0, i], [SIZE - 1, i]]).flat();
  for (const spin of SPINS) for (let part = 0; part < 1; part += 0.05) {
    const { covered, at } = shoot(place(mesh, turned({ ...GEOMETRY, spin }, part)));
    expect(covered).toBeGreaterThan(SIZE * SIZE * 0.05);
    expect(edge.some(([x, y]) => at(x, y)[3] > 0)).toBe(false);
  }
  const spot = (index: number) => { const { x, y, z } = mesh.vertices[index]; return [x, y, z].map((value) => Math.round(value * 1e4) + 0).join(); };
  const edges = new Map<string, number>();
  for (const corners of mesh.faces.map((face) => face.map(spot)).filter((face) => new Set(face).size === 3)) {
    corners.forEach((from, i) => { const key = [from, corners[(i + 1) % 3]].sort().join(" "); edges.set(key, (edges.get(key) ?? 0) + 1); });
  }
  expect([...edges.values()].every((count) => count === 2)).toBe(true);
  const outward = mesh.vertices.filter(({ x, y, z, nx, ny, nz }) => {
    const ring = shape === "donut" ? 0.62 / Math.hypot(x, z) : 0;
    return (x - x * ring) * nx + y * ny + (z - z * ring) * nz > 0;
  });
  expect(outward.length).toBe(mesh.vertices.length);
});

test("the spongecube starts over with the whole picture and shows something in all but one frame", () => {
  const scene = storyboard(1, 1), covered = Array.from({ length: SPONGECUBE_FRAMES }, (_, i) => shoot(...scene(i)).covered);
  expect(covered.filter((count) => count === 0)).toHaveLength(1);
  for (const frame of [5, 17, 23, 32, 39]) expect(covered[frame]).toBe(SIZE * SIZE);
  expect(covered[14]).toBeLessThan(SIZE * SIZE / 2);
  const wide = storyboard(1, 1 / 3);
  for (let i = 10; i < 17; i++) expect(shoot(...wide(i)).covered).toBeGreaterThan(SIZE * SIZE * 0.01);
});

test("a spinning picture is mirrored for half of the turn and never vanishes", () => {
  const widths = Array.from({ length: 30 }, (_, i) => squeeze(i, 30));
  expect(widths[0]).toBe(1);
  expect(widths[15]).toBe(-1);
  expect(Math.min(...widths.map(Math.abs))).toBeGreaterThan(0);
});
