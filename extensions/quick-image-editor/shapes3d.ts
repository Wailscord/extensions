import { place, type Mesh, type Vertex } from "./raster";

export const SHAPES = ["cube", "prism", "pyramid", "sphere", "coin", "cylinder", "donut"] as const;
export type Shape = typeof SHAPES[number];

type Corner = [x: number, y: number, z: number, u: number, v: number];
type Ring = [radius: number, y: number, outward: number, up: number, v: number];

export function join(...meshes: Mesh[]): Mesh {
  const vertices: Vertex[] = [], faces: Mesh["faces"] = [];
  for (const mesh of meshes) {
    const start = vertices.length;
    vertices.push(...mesh.vertices);
    faces.push(...mesh.faces.map(([a, b, c]): [number, number, number] => [a + start, b + start, c + start]));
  }
  return { ...meshes[0], vertices, faces };
}

export function flat(corners: Corner[]): Mesh {
  const [a, b, c] = corners, p = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const normal = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], length = Math.hypot(...normal);
  const [nx, ny, nz] = normal.map((part) => part / length);
  return {
    vertices: corners.map(([x, y, z, u, v]) => ({ x, y, z, nx, ny, nz, u, v })),
    faces: corners.slice(2).map((_, i): [number, number, number] => [0, i + 1, i + 2]),
  };
}

export function sheet(left: number, top: number, right: number, bottom: number, [u0, v0, u1, v1] = [0, 0, 1, 1], z = 0): Mesh {
  return flat([[left, top, z, u0, v0], [right, top, z, u1, v0], [right, bottom, z, u1, v1], [left, bottom, z, u0, v1]]);
}

function walls(sides: number, topRadius: number, radius: number, half: number): Mesh[] {
  return Array.from({ length: sides }, (_, i) => {
    const from = ((i - 0.5) / sides) * 2 * Math.PI, to = ((i + 0.5) / sides) * 2 * Math.PI;
    const corner = (angle: number, r: number, y: number, u: number, v: number): Corner => [Math.sin(angle) * r, y, Math.cos(angle) * r, u, v];
    const lower = [corner(to, radius, half, 1, 1), corner(from, radius, half, 0, 1)];
    return flat(topRadius ? [corner(from, topRadius, -half, 0, 0), corner(to, topRadius, -half, 1, 0), ...lower] : [corner(from, 0, -half, 0.5, 0), ...lower]);
  });
}

function lid(sides: number, radius: number, y: number, side: 1 | -1, turn = 0): Mesh {
  return flat(Array.from({ length: sides }, (_, i): Corner => {
    const angle = side * ((i - turn) / sides) * 2 * Math.PI, x = Math.sin(angle) * radius, z = Math.cos(angle) * radius;
    return [x, y, z, 0.5 + x / radius / 2, 0.5 - side * z / radius / 2];
  }));
}

function lathe(rings: Ring[], repeat: number, segments = 48): Mesh {
  const vertices: Vertex[] = [], faces: Mesh["faces"] = [], width = segments + 1;
  rings.forEach(([radius, y, outward, up, v], ring) => {
    for (let i = 0; i <= segments; i++) {
      const angle = (i / segments - 0.5 / repeat) * 2 * Math.PI, sin = Math.sin(angle), cos = Math.cos(angle);
      vertices.push({ x: sin * radius, y, z: cos * radius, nx: sin * outward, ny: up, nz: cos * outward, u: repeat * i / segments, v });
      if (ring === 0 || i === 0) continue;
      const here = ring * width + i;
      faces.push([here, here - 1, here - width], [here - 1, here - width - 1, here - width]);
    }
  });
  return { vertices, faces };
}

export function box(halfWidth: number, halfHeight: number, halfDepth: number): Record<"front" | "back" | "left" | "right" | "top" | "bottom", Mesh> {
  const [x, y, z] = [halfWidth, halfHeight, halfDepth];
  return {
    front: sheet(-x, -y, x, y, undefined, z),
    back: flat([[x, -y, -z, 0, 0], [-x, -y, -z, 1, 0], [-x, y, -z, 1, 1], [x, y, -z, 0, 1]]),
    left: flat([[-x, -y, -z, 0, 0], [-x, -y, z, 1, 0], [-x, y, z, 1, 1], [-x, y, -z, 0, 1]]),
    right: flat([[x, -y, z, 0, 0], [x, -y, -z, 1, 0], [x, y, -z, 1, 1], [x, y, z, 0, 1]]),
    top: flat([[-x, -y, -z, 0, 0], [x, -y, -z, 1, 0], [x, -y, z, 1, 1], [-x, -y, z, 0, 1]]),
    bottom: flat([[-x, y, z, 0, 0], [x, y, z, 1, 0], [x, y, -z, 1, 1], [-x, y, -z, 0, 1]]),
  };
}

const arc = (count: number, from: number, to: number) => Array.from({ length: count + 1 }, (_, i) => from + (to - from) * i / count);

function coin(): Mesh {
  const { vertices, faces } = join(lid(48, 0.85, -0.09, -1), lid(48, 0.85, 0.09, 1), lathe([[0.85, -0.09, 1, 0, 0], [0.85, 0.09, 1, 0, 0.04]], 1));
  return { faces, vertices: vertices.map(({ y, z, ny, nz, ...rest }) => ({ ...rest, y: -z, z: y, ny: -nz, nz: ny })) };
}

const MODELS: Record<Shape, () => Mesh> = {
  cube: () => join(...Object.values(box(0.58, 0.58, 0.58))),
  prism: () => join(...walls(3, 0.78, 0.78, 0.6), lid(3, 0.78, -0.6, -1, 0.5), lid(3, 0.78, 0.6, 1, 0.5)),
  pyramid: () => join(...walls(4, 0, 0.88, 0.64), lid(4, 0.88, 0.64, 1, 0.5)),
  sphere: () => lathe(arc(24, -Math.PI / 2, Math.PI / 2).map((angle): Ring => [0.85 * Math.cos(angle), 0.85 * Math.sin(angle), Math.cos(angle), Math.sin(angle), 0.5 + angle / Math.PI]), 2),
  coin,
  cylinder: () => join(lathe([[0.6, -0.62, 1, 0, 0], [0.6, 0.62, 1, 0, 1]], 2), lid(48, 0.6, -0.62, -1), lid(48, 0.6, 0.62, 1)),
  donut: () => lathe(arc(24, 0, 2 * Math.PI).map((angle): Ring => [0.62 - 0.29 * Math.cos(angle), -0.29 * Math.sin(angle), -Math.cos(angle), -Math.sin(angle), angle / Math.PI]), 4),
};

const REACH = 0.94;

export function model(shape: Shape): Mesh {
  const mesh = MODELS[shape](), reach = Math.max(...mesh.vertices.map(({ x, y, z }) => Math.hypot(x, y, z)));
  return { ...place(mesh, { scale: Math.min(1, REACH / reach) }), lit: true };
}
