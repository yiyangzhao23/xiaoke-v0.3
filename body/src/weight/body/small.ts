// Small sums that several files here need, and that are about nothing of hers.
import { clamp, size, times, type Quat, type Vec } from "../../maths/index.ts";

// The same vector, but no longer than that.
export const eases = (v: Vec, most: number): Vec =>
  times(v, Math.min(1, most / (size(v) || 1)));

// How much of a pull there can be of so much. Never nothing, or it could not
// come back.
export const within = (most: number, much: number): number =>
  clamp(most / Math.max(much, 1e-9), 1e-4, 1);

// The turn of part i, from a long array of them.
export const quatOf = (v: Float64Array, i: number): Quat => [
  v[4 * i],
  v[4 * i + 1],
  v[4 * i + 2],
  v[4 * i + 3],
];

// The turn that comes of an axis times an angle.
export const spinBy = (v: Vec): Quat => {
  const angle = size(v);
  const s = angle < 1e-9 ? 0.5 : Math.sin(angle / 2) / angle;
  return [v[0] * s, v[1] * s, v[2] * s, Math.cos(angle / 2)];
};
