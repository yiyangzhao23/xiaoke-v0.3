// The floor as she has to walk it: what stands in her way, where there is room for
// her, and the shortest way between points round all that. Where she wants to go is
// decided in way.ts.
import { clamp, degree } from "../maths/index.ts";
import type { Room, Thing } from "./room.ts";

export type Point = readonly [number, number]; // x and z

// Between the middle of her and an edge, in metres: walking by, round something
// small on the floor, and at a wall.
export const by = 0.32;
const small = 0.18;
const wall = 0.28;

// Metres between two points.
export const far = (a: Point, b: Point): number =>
  Math.hypot(a[0] - b[0], a[1] - b[1]);
// Which way one faces from there to there, in degrees.
export const faceTo = (from: Point, to: Point): number =>
  Math.atan2(to[0] - from[0], to[1] - from[1]) / degree;
// The point so many metres before somebody who faces that way.
export const ahead = ([x, z]: Point, face: number, by: number): Point => [
  x + Math.sin(face * degree) * by,
  z + Math.cos(face * degree) * by,
];

// What she goes round, and how far from it she keeps.
export type Block = { thing: Thing; gap: number };
const blocks = (room: Room): Block[] =>
  room.things.flatMap((thing) =>
    thing.solid
      ? [{ thing, gap: by }]
      : thing.hold && thing.at[1] < 0.1
        ? [{ thing, gap: small }]
        : [],
  );
// A point as the thing has it: to its left and before it; and back.
export function own({ at, face }: Thing, [x, z]: Point): Point {
  const [c, s] = [Math.cos(face * degree), Math.sin(face * degree)];
  const [dx, dz] = [x - at[0], z - at[2]];
  return [dx * c - dz * s, dx * s + dz * c];
}
export function placed({ at, face }: Thing, [a, b]: Point): Point {
  const [c, s] = [Math.cos(face * degree), Math.sin(face * degree)];
  return [at[0] + a * c + b * s, at[2] - a * s + b * c];
}
// Whether the straight line between two points goes through the thing, or
// nearer by it than the gap.
function through({ thing, gap }: Block, a: Point, b: Point) {
  const [p, q] = [own(thing, a), own(thing, b)];
  let [enters, leaves] = [0, 1];
  for (const k of [0, 1] as const) {
    const half = thing.size[k * 2] / 2 + gap - 1e-6;
    const d = q[k] - p[k];
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(p[k]) >= half) return false;
      continue;
    }
    const [u, v] = [(-half - p[k]) / d, (half - p[k]) / d];
    enters = Math.max(enters, Math.min(u, v));
    leaves = Math.min(leaves, Math.max(u, v));
  }
  return enters < leaves;
}
const within = (block: Block, p: Point) => through(block, p, p);

// Points around a thing, so far from its edges: the four corners, or along the
// sides too.
export function around({ thing, gap }: Block, sides = false): Point[] {
  const [w, d] = [thing.size[0] / 2 + gap, thing.size[2] / 2 + gap];
  const at = sides ? [-1, -0.5, 0, 0.5, 1] : [-1, 1];
  return at.flatMap((u) =>
    at
      .filter((v) => Math.max(Math.abs(u), Math.abs(v)) === 1)
      .map((v) => placed(thing, [u * w, v * d])),
  );
}

export type Found = { long: number; way: Point[] };
export type Floor = {
  // Whether there is room for her.
  free(p: Point): boolean;
  // The nearest point with room for her, if she is too near to something, as after
  // she sat on it.
  out(from: Point): Point | undefined;
  // The shortest way from one point to each of the others, or none. All of them
  // are free; so is every line that is used.
  shortest(from: Point, goals: Point[]): (Found | undefined)[];
};
// The floor of a room with what stands on it now.
export function floorOf(room: Room): Floor {
  const all = blocks(room);
  const { wide, deep } = room.floor;
  const [w, d] = [wide / 2 - wall, deep / 2 - wall];
  const free = (p: Point) =>
    Math.abs(p[0]) <= w &&
    Math.abs(p[1]) <= d &&
    !all.some((b) => within(b, p));

  function out(from: Point) {
    if (free(from)) return from;
    const ways = all
      .filter((b) => within(b, from))
      .flatMap((b) => around({ ...b, gap: b.gap + 1e-3 }, true));
    ways.push([clamp(from[0], -w, w), clamp(from[1], -d, d)]);
    return ways.filter(free).sort((a, b) => far(from, a) - far(from, b))[0];
  }

  function shortest(from: Point, goals: Point[]) {
    const corners = all
      .flatMap((b) => around({ ...b, gap: b.gap + 1e-3 }))
      .filter(free);
    const points = [from, ...corners, ...goals];
    const length = points.map((_, i) => (i ? Infinity : 0));
    const last = points.map(() => 0);
    const open = new Set(points.keys());
    while (open.size) {
      let i = -1;
      for (const k of open) if (i < 0 || length[k] < length[i]) i = k;
      open.delete(i);
      if (length[i] === Infinity) break;
      for (const k of open) {
        const more = length[i] + far(points[i], points[k]);
        if (more >= length[k]) continue;
        if (all.some((b) => through(b, points[i], points[k]))) continue;
        [length[k], last[k]] = [more, i];
      }
    }
    return goals.map((_, g) => {
      let i = 1 + corners.length + g;
      if (length[i] === Infinity) return undefined;
      const long = length[i];
      const way: Point[] = [];
      for (; i; i = last[i]) way.unshift(points[i]);
      return { long, way };
    });
  }
  return { free, out, shortest };
}
