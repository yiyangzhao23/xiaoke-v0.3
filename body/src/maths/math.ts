// Vectors and rotations as plain numbers, so the body can be worked out and
// tested without a renderer. x is her left, y is up, z is towards the viewer.
export type Vec = readonly [number, number, number];
// x, y, z, w.
export type Quat = readonly [number, number, number, number];

// One made number by number: 0 is x, 1 is y, 2 is z.
export const vec = (number: (k: 0 | 1 | 2) => number): Vec => [
  number(0),
  number(1),
  number(2),
];
export const zero: Vec = [0, 0, 0];
export const still: Quat = [0, 0, 0, 1];
export const degree = Math.PI / 180;

export const clamp = (v: number, low: number, high: number): number =>
  Math.min(high, Math.max(low, v));
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
// 0 to 1 without a corner at either end.
export const ease = (t: number): number => {
  const u = clamp(t, 0, 1);
  return u * u * u * (10 - 15 * u + 6 * u * u);
};

// Sums, lengths and directions.
export const add = (a: Vec, b: Vec): Vec => [
  a[0] + b[0],
  a[1] + b[1],
  a[2] + b[2],
];
export const sub = (a: Vec, b: Vec): Vec => [
  a[0] - b[0],
  a[1] - b[1],
  a[2] - b[2],
];
export const times = (a: Vec, k: number): Vec => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec, b: Vec): number =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const size = (a: Vec): number => Math.hypot(a[0], a[1], a[2]);
export const between = (a: Vec, b: Vec, t: number): Vec => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
  mix(a[2], b[2], t),
];
export const unit = (a: Vec, instead: Vec = [0, 1, 0]): Vec => {
  const n = size(a);
  return n < 1e-9 ? instead : [a[0] / n, a[1] / n, a[2] / n];
};
// The part of a that is at right angles to the direction n.
export const across = (a: Vec, n: Vec): Vec => sub(a, times(n, dot(a, n)));

// ---- rotations ----
// First b, then a.
export const mul = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const back = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]];
// A direction after a turn.
export const turned = (q: Quat, v: Vec): Vec => {
  const u: Vec = [q[0], q[1], q[2]];
  const t = times(cross(u, v), 2);
  return add(add(v, times(t, q[3])), cross(u, t));
};
// A turn about an axis, in radians.
export const about = (axis: Vec, angle: number): Quat => {
  const s = Math.sin(angle / 2);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
};
// A rotation as one vector: its axis times its angle, the short way round.
export const spin = (v: Vec): Quat => {
  const angle = size(v);
  return angle < 1e-9
    ? [v[0] / 2, v[1] / 2, v[2] / 2, 1]
    : about(times(v, 1 / angle), angle);
};
export const unspin = (q: Quat): Vec => {
  const w = q[3] < 0 ? -1 : 1;
  const v: Vec = [q[0] * w, q[1] * w, q[2] * w];
  const s = size(v);
  if (s < 1e-9) return times(v, 2);
  return times(v, (2 * Math.atan2(s, q[3] * w)) / s);
};
// So much of a rotation, 0 to 1, and the way between two of them.
export const part = (q: Quat, t: number): Quat => spin(times(unspin(q), t));
export const slerp = (a: Quat, b: Quat, t: number): Quat =>
  mul(a, part(mul(back(a), b), t));
// The shortest rotation that takes direction a to direction b.
export const swing = (a: Vec, b: Vec): Quat => {
  const d = dot(a, b);
  if (d < -0.999999) {
    const side: Vec = Math.abs(a[1]) < 0.9 ? cross(a, [0, 1, 0]) : [1, 0, 0];
    return about(unit(side), Math.PI);
  }
  const c = cross(a, b);
  const n = Math.hypot(c[0], c[1], c[2], 1 + d);
  return [c[0] / n, c[1] / n, c[2] / n, (1 + d) / n];
};
// How far q turns about the axis n itself.
export const twistOf = (q: Quat, n: Vec): number => {
  const angle = 2 * Math.atan2(q[0] * n[0] + q[1] * n[1] + q[2] * n[2], q[3]);
  return angle > Math.PI
    ? angle - 2 * Math.PI
    : angle < -Math.PI
      ? angle + 2 * Math.PI
      : angle;
};
// The rotation whose x, y and z axes are these.
export const axes = (x: Vec, y: Vec, z: Vec): Quat => {
  const trace = x[0] + y[1] + z[2];
  let q: [number, number, number, number];
  if (trace > 0) {
    const s = Math.sqrt(trace + 1) * 2;
    q = [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4];
  } else if (x[0] > y[1] && x[0] > z[2]) {
    const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2;
    q = [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s];
  } else if (y[1] > z[2]) {
    const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2;
    q = [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s];
  } else {
    const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2;
    q = [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
  }
  return q;
};
// The rotation that carries one pair of directions, a and a', to b and b'.
// The first of each pair is kept exactly.
export const carry = (a: Vec, a2: Vec, b: Vec, b2: Vec): Quat => {
  const frame = (f: Vec, s: Vec) => {
    const y = unit(across(s, f), unit(across([0.31, 0.83, 0.47], f)));
    return axes(f, y, cross(f, y));
  };
  return mul(frame(b, b2), back(frame(a, a2)));
};

// A repeatable source of small differences, so no two movements are the same
// and a test can still repeat one.
export function chance(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// Slow, uneven drift between -1 and 1. Each k is a different one.
export function drift(k: number, t: number): number {
  const at = (n: number) => {
    const v = Math.sin(n * 127.1 + k * 311.7) * 43758.5453;
    return (v - Math.floor(v)) * 2 - 1;
  };
  const n = Math.floor(t);
  return mix(at(n), at(n + 1), ease(t - n));
}
