export type Color = readonly [red: number, green: number, blue: number];

export interface Texture {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export interface Vertex {
  x: number;
  y: number;
  z: number;
  nx: number;
  ny: number;
  nz: number;
  u: number;
  v: number;
}

export interface Mesh {
  vertices: Vertex[];
  faces: [number, number, number][];
  tint?: Color;
  lit?: boolean;
  dim?: number;
}

export interface Placement {
  x?: number;
  y?: number;
  z?: number;
  scale?: number;
  turnX?: number;
  turnY?: number;
  turnZ?: number;
}

export interface Surface {
  width: number;
  height: number;
  color: Uint8ClampedArray<ArrayBuffer>;
  depth: Float32Array;
}

interface Point {
  x: number;
  y: number;
  near: number;
  light: number;
  u: number;
  v: number;
}

const FOCUS = 3.2;
const LIGHT = [-0.36, -0.52, 0.775] as const;
const DEGREE = Math.PI / 180;

export function surface(width: number, height: number): Surface {
  return { width, height, color: new Uint8ClampedArray(width * height * 4), depth: new Float32Array(width * height) };
}

export function clear({ color, depth }: Surface): void {
  color.fill(0);
  depth.fill(0);
}

export function place(mesh: Mesh, { x = 0, y = 0, z = 0, scale = 1, turnX = 0, turnY = 0, turnZ = 0 }: Placement): Mesh {
  const [cx, sx, cy, sy, cz, sz] = [turnX, turnY, turnZ].flatMap((angle) => [Math.cos(angle * DEGREE), Math.sin(angle * DEGREE)]);
  const turn = (px: number, py: number, pz: number) => {
    const ax = px * cy + pz * sy, az = pz * cy - px * sy;
    const by = py * cx - az * sx, bz = py * sx + az * cx;
    return [ax * cz - by * sz, ax * sz + by * cz, bz] as const;
  };
  return { ...mesh, vertices: mesh.vertices.map((vertex) => {
    const [px, py, pz] = turn(vertex.x * scale, vertex.y * scale, vertex.z * scale), [nx, ny, nz] = turn(vertex.nx, vertex.ny, vertex.nz);
    return { ...vertex, x: px + x, y: py + y, z: pz + z, nx, ny, nz };
  }) };
}

export function paint(target: Surface, mesh: Mesh, texture: Texture): void {
  const unit = Math.max(target.width, target.height) / 2, { lit = false, dim = 1 } = mesh;
  const points = mesh.vertices.map(({ x, y, z, nx, ny, nz, u, v }): Point | undefined => {
    if (z > FOCUS * 0.92) return;
    const near = FOCUS / (FOCUS - z);
    const light = lit ? 0.5 + 0.6 * Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]) : 1;
    return { x: target.width / 2 + x * near * unit, y: target.height / 2 + y * near * unit, near, light: light * dim, u, v };
  });
  for (const [first, second, third] of mesh.faces) {
    const a = points[first], b = points[second], c = points[third];
    if (a && b && c) fill(target, texture, mesh.tint, a, b, c);
  }
}

const wrap = (value: number) => value > 1 ? value - Math.floor(value) : Math.max(0, value);

function fill({ width, height, color, depth }: Surface, texture: Texture, tint: Color | undefined, a: Point, b: Point, c: Point): void {
  const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  if (Math.abs(area) < 1e-6) return;
  const left = Math.max(0, Math.floor(Math.min(a.x, b.x, c.x))), right = Math.min(width, Math.ceil(Math.max(a.x, b.x, c.x)));
  const top = Math.max(0, Math.floor(Math.min(a.y, b.y, c.y))), bottom = Math.min(height, Math.ceil(Math.max(a.y, b.y, c.y)));
  for (let row = top; row < bottom; row++) for (let column = left; column < right; column++) {
    const x = column + 0.5, y = row + 0.5;
    const wa = ((b.x - x) * (c.y - y) - (b.y - y) * (c.x - x)) / area, wb = ((c.x - x) * (a.y - y) - (c.y - y) * (a.x - x)) / area, wc = 1 - wa - wb;
    if (wa < -1e-6 || wb < -1e-6 || wc < -1e-6) continue;
    const near = wa * a.near + wb * b.near + wc * c.near, index = row * width + column;
    if (near <= depth[index]) continue;
    const light = wa * a.light + wb * b.light + wc * c.light, at = index * 4;
    if (tint) {
      for (let i = 0; i < 3; i++) color[at + i] = tint[i] * light;
    } else {
      const u = wrap((wa * a.near * a.u + wb * b.near * b.u + wc * c.near * c.u) / near), v = wrap((wa * a.near * a.v + wb * b.near * b.v + wc * c.near * c.v) / near);
      const from = (Math.min(texture.height - 1, Math.floor(v * texture.height)) * texture.width + Math.min(texture.width - 1, Math.floor(u * texture.width))) * 4;
      if (texture.data[from + 3] < 128) continue;
      for (let i = 0; i < 3; i++) color[at + i] = texture.data[from + i] * light;
    }
    color[at + 3] = 255;
    depth[index] = near;
  }
}
