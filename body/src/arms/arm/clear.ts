// How a hand stays outside her: its wrist gives way until no part of the hand is in her
// head, her body or her clothes.
import {
  add,
  mix,
  size,
  sub,
  times,
  turned,
  unit,
  zero,
  type Quat,
  type Vec,
} from "../../maths/index.ts";
import type { Hand, Side, Touch } from "../../score/index.ts";
import { closest, type Shape } from "../../figure/index.ts";

// The place nearest to the wrist where the hand is outside, turned like q.
export function clear(
  { figure, solid, placed, inside }: Shape,
  side: Side,
  wrist: Vec,
  q: Quat,
  hand: Hand,
  touch?: Touch,
): Vec {
  const R = figure.reach;
  const open01 = hand.fingers
    ? Math.max(hand.fingers.straight[1], hand.fingers.straight[2])
    : 0.75;
  const long = touch === "tip" ? 0.5 : mix(0.55, 0.95, open01);
  for (let i = 0; i < 4; i++) {
    let deepest = 0;
    let push: Vec = zero;
    for (const ball of solid) {
      const [a, b] = placed(ball);
      const way = turned(q, [side === "left" ? 1 : -1, 0, 0]);
      const p1 = add(wrist, times(way, 0.12 * R));
      const p2 = add(wrist, times(way, long * R));
      const [on, core] = closest(p1, p2, a, b);
      const gap = sub(on, core);
      const deep = ball.r + 0.2 * R - size(gap);
      if (deep > deepest) {
        deepest = deep;
        push = times(unit(gap, [0, 0, 1]), deep);
      }
    }
    const way = turned(q, [side === "left" ? 1 : -1, 0, 0]);
    for (const k of [0, 0.4, long]) {
      const out = inside(add(wrist, times(way, k * R)), 0.17 * R);
      if (size(out) > deepest) {
        deepest = size(out);
        push = out;
      }
    }
    if (deepest < 1e-5) break;
    wrist = add(wrist, push);
  }
  return wrist;
}
