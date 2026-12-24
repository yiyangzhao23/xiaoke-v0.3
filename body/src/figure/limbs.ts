// Small geometry that limbs need: a joint between two bones, two bones that pass
// each other, a turn said in degrees.
import {
  about,
  across,
  add,
  clamp,
  degree,
  dot,
  mul,
  size,
  sub,
  times,
  unit,
  type Quat,
  type Vec,
} from "../maths/index.ts";

// Where two lines are nearest to each other: one from a to b, one from c to d.
export function closest(a: Vec, b: Vec, c: Vec, d: Vec): [Vec, Vec] {
  const u = sub(b, a),
    v = sub(d, c),
    w = sub(a, c);
  const uu = dot(u, u),
    vv = dot(v, v),
    uv = dot(u, v),
    uw = dot(u, w),
    vw = dot(v, w);
  const det = uu * vv - uv * uv;
  let s =
    det > 1e-12
      ? clamp((uv * vw - vv * uw) / det, 0, 1)
      : uu > 1e-12
        ? clamp(-uw / uu, 0, 1)
        : 0;
  const t = vv > 1e-12 ? clamp((uv * s + vw) / vv, 0, 1) : 0;
  if (uu > 1e-12) s = clamp((uv * t - uw) / uu, 0, 1);
  return [add(a, times(u, s)), add(c, times(v, t))];
}

// The turn for so many degrees up, to her left and tilted.
export const angles = (up: number, turn: number, tilt: number): Quat =>
  mul(
    about([0, 1, 0], turn * degree),
    mul(about([1, 0, 0], -up * degree), about([0, 0, 1], -tilt * degree)),
  );

// The joint between two limbs of these lengths, on the side the hint is on.
export function bendAt(
  from: Vec,
  to: Vec,
  hint: Vec,
  first: number,
  second: number,
): Vec {
  const line = sub(to, from);
  const d = clamp(size(line), Math.abs(first - second) + 1e-4, first + second);
  const n = unit(line);
  const along = (first * first + d * d - second * second) / (2 * d);
  const off = Math.sqrt(Math.max(0, first * first - along * along));
  const p = unit(across(sub(hint, from), n), unit(across([0, 0, -1], n)));
  return add(from, add(times(n, along), times(p, off)));
}
