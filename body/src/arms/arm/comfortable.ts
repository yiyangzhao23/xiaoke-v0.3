// Where her elbow is best for a wrist and a hand that are to be somewhere: low and to
// her side, outside her, and so that the wrist has little to do.
import {
  across,
  add,
  back,
  between,
  cross,
  degree,
  mul,
  size,
  sub,
  times,
  unit,
  type Quat,
  type Vec,
} from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";
import { bendAt, closest, type Shape } from "../../figure/index.ts";
import { armTurns, sideways, wristOf } from "./bends.ts";

// The most comfortable elbow. Hint is the way it is asked to point, x to its side.
export function comfortable(
  { W, upper, fore, solid, placed, inside }: Shape,
  side: Side,
  shoulder: Vec,
  wrist: Vec,
  hand?: Quat,
  hint?: Vec,
): Vec {
  const s = side === "left" ? 1 : -1;
  const line = sub(wrist, shoulder);
  const n = unit(line);
  const wish: Vec = hint
    ? [hint[0] * s, hint[1], hint[2]]
    : [0.62 * s, -0.72, -0.32];
  const easy = unit(across(wish, n), [0, 0, -1]);
  const other = cross(n, easy);
  const balls = solid.map((ball) => ({ at: placed(ball), r: ball.r * 0.94 }));
  let best = Infinity;
  let elbow = shoulder;
  let found = 0;
  const attempt = (angle: number) => {
    const way = add(
      times(easy, Math.cos(angle)),
      times(other, Math.sin(angle)),
    );
    const e = bendAt(shoulder, wrist, add(shoulder, way), upper, fore);
    let cost = (hint ? 9 : 0.85) * (1 - Math.cos(angle));
    cost += 1.2 * Math.max(0, (e[1] - shoulder[1]) / upper + 0.1);
    cost += 0.9 * Math.max(0, (e[2] - shoulder[2]) / upper - 0.45);
    if (hand) {
      const { f } = armTurns(side, shoulder, e, wrist);
      const { roll, flex, thumb } = wristOf(side, mul(back(f), hand));
      // Sideways a wrist gives little. Past that the hand tilts with the
      // forearm, which costs less than an elbow in an odd place.
      const aslant = Math.min(Math.abs(thumb), sideways);
      cost += 0.45 * (flex / 0.95) ** 2 + 0.8 * (aslant / 0.45) ** 2;
      cost += 0.8 * (Math.abs(thumb) - aslant);
      cost += 0.4 * (roll / 1.45) ** 4;
    }
    const half = between(shoulder, e, 0.55);
    const near = between(e, wrist, 0.7);
    for (const { at, r } of balls) {
      const [u, v] = closest(half, e, ...at);
      const [x, y] = closest(e, near, ...at);
      cost += 900 * Math.max(0, r + 0.2 * W - size(sub(u, v))) ** 2;
      cost += 900 * Math.max(0, r + 0.17 * W - size(sub(x, y))) ** 2;
    }
    for (const k of [0, 0.4]) {
      const deep = size(inside(between(e, wrist, k), 0.12 * W));
      cost += 500 * deep * deep;
    }
    if (cost < best) {
      best = cost;
      elbow = e;
      found = angle;
    }
  };
  // All the way round in large steps, then closer about the best.
  for (let k = -6; k < 6; k++) attempt((k * Math.PI) / 6);
  for (const step of [15, 7.5]) {
    const from = found;
    attempt(from - step * degree);
    attempt(from + step * degree);
  }
  return elbow;
}
