// The way round: many turns about the shoulder lead a hand from one direction to
// another. A long way goes past the front of her, not round the side, and never through
// her: neither as she stands now nor as she will stand then.
import {
  about,
  across,
  add,
  cross,
  dot,
  mix,
  mul,
  size,
  slerp,
  spin,
  sub,
  swing,
  times,
  turned,
  unit,
  unspin,
  type Quat,
  type Vec,
} from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";
import { bendAt, type Shape } from "../../figure/index.ts";
import { clear, drawnIn, type Arm, type Was } from "../arm/index.ts";

// Where a hand is to be, and the shoulder it hangs on.
export type End = { wrist: Vec; hand?: Quat; shoulder: Vec };
export type Round = {
  over: number; // how far to turn about the new direction
  elbow: number; // and the elbow about the arm
  far: number; // how far the elbow goes, in metres
};
type Way = { over: number; v: Vec; elbow: number; cost: number };

// How far an elbow is turned from there about the line to its hand.
export function elbowAt(is: Was, root: Vec, from: Vec): number {
  const m = unit(sub(is.wrist, root));
  const at = unit(across(sub(is.elbow, root), m), from);
  return Math.atan2(dot(cross(from, at), m), dot(from, at));
}

// All ways that are looked at, each with what it costs to go it.
function waysFrom(
  side: Side,
  { wide, was: [is] }: Arm,
  n: Vec,
  now: End,
  pole: Vec,
) {
  const s = side === "left" ? 1 : -1;
  const start = unit(sub(is.wrist, now.shoulder));
  return Array.from({ length: 17 }, (_, i): Way[] => {
    const over = (i - 8) * 0.35;
    const v = unspin(mul(swing(n, start), about(n, over)));
    const midway = turned(spin(times(v, 0.5)), n);
    const bias = dot(midway, unit([0.45 * s, -0.1, 0.9]));
    const cost = size(v) - 1.5 * (wide / Math.PI) * bias;
    // The elbow goes round that line one way or the other.
    const turn = elbowAt(is, now.shoulder, turned(spin(v), pole));
    return [turn, turn - 2 * Math.PI * Math.sign(turn)]
      .filter((e) => Math.abs(e) < 4.5)
      .map((e) => ({ over, v, elbow: e, cost: cost + 0.5 * Math.abs(e) }));
  }).flat();
}

// The best way for an arm to its end, as she stands now and as she will stand then
// with this body.
export function wayRound(
  her: Shape,
  side: Side,
  a: Arm,
  now: End,
  then: End,
  stands: Shape["body"],
): Round {
  const { W, upper, fore, body, inside } = her;
  const [is] = a.was;
  const n = unit(sub(now.wrist, now.shoulder));
  const long = size(sub(is.wrist, now.shoulder));
  const pole = turned(swing(a.line, n), a.bulge);
  const ways = waysFrom(side, a, n, now, pole);
  // Where the arm is on a way when u of it is done.
  const on = (way: Way, { wrist, shoulder }: End, u: number) => {
    const to = sub(wrist, shoulder);
    const line = turned(spin(times(way.v, 1 - u)), unit(to));
    const far = mix(long, size(to), u) * drawnIn(a.wide, u);
    const at = add(shoulder, times(line, far));
    const bulge = turned(
      about(line, way.elbow * (1 - u)),
      turned(spin(times(way.v, 1 - u)), pole),
    );
    const bent = bendAt(shoulder, at, add(shoulder, bulge), upper, fore);
    return { at, elbow: bent };
  };
  // How far the hand would have to give way, the more the nearer that is.
  const parts = [0.2, 0.35, 0.5, 0.65, 0.8];
  const count = (end: End, share: (u: number) => number) => {
    for (const way of ways)
      for (const u of parts) {
        const { at, elbow } = on(way, end, u);
        const q = slerp(a.palm, end.hand ?? a.palm, u);
        const gives = size(sub(clear(her, side, at, q, a.hand), at));
        const deep = size(inside(elbow, 0.12 * W));
        way.cost += (8 / W) * (gives + deep) * share(u);
      }
  };
  if (now === then) count(now, () => 1);
  else {
    count(now, (u) => 1 - u);
    const saved = { ...body };
    Object.assign(body, stands);
    count(then, (u) => u);
    Object.assign(body, saved);
  }
  const best = ways.reduce((a, b) => (b.cost < a.cost ? b : a));
  // The elbow may have further to go than the hand.
  let far = 0;
  let last = is.elbow;
  for (const u of [...parts, 1]) {
    const { elbow } = on(best, now, u);
    far += size(sub(elbow, last));
    last = elbow;
  }
  return { over: best.over, elbow: best.elbow, far };
}
