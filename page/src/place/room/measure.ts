// Small sums that several parts of a room need.
import type { Thing } from "@xiaoke/body";

export const degree = Math.PI / 180;

/** From 0 at one value to 1 at the other, slow at both ends. */
export const ease = (from: number, to: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Where a point of the floor is, seen from a thing: to its left, before it. */
export function from(t: Thing, x: number, z: number): [number, number] {
  const f = t.face * degree;
  const [dx, dz] = [x - t.at[0], z - t.at[2]];
  return [
    dx * Math.cos(f) - dz * Math.sin(f),
    dx * Math.sin(f) + dz * Math.cos(f),
  ];
}
