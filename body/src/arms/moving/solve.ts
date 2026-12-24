// The arm in one frame: along its way about the shoulder, the part that touches where
// it belongs, the hand outside her and above the floor, and the elbow too. What moves
// it besides, a wave or a tap of the wrist, comes on top in move-arm.ts.
import {
  about,
  across,
  add,
  back,
  clamp,
  cross,
  dot,
  mul,
  size,
  slerp,
  spin,
  sub,
  swing,
  times,
  turned,
  unit,
  type Quat,
  type Vec,
} from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";
import { bendAt, type Shape } from "../../figure/index.ts";
import {
  armTurns,
  clear,
  createStretch,
  drawnIn,
  limited,
  touches,
  type Arm,
  type Arms,
} from "../arm/index.ts";
import type { Goal } from "../going/index.ts";

// Where the elbow is, how both bones are turned, and how the hand sits on the forearm.
type Bones = { elbow: Vec; u: Quat; f: Quat };
export type Solved = Bones & { bend: Quat };
export type Solve = (side: Side, t: number, g: Goal, shoulder: Vec) => Solved;

const lowest = 0.045; // for her elbow, in metres

// The way an elbow has to point to be above the floor: it goes round the line from the
// shoulder to the hand.
function elbowUp(shoulder: Vec, elbow: Vec, wrist: Vec): Vec {
  const m = unit(sub(wrist, shoulder));
  const from = sub(elbow, shoulder);
  const on = add(shoulder, times(m, dot(from, m)));
  const out = sub(elbow, on);
  const up = across([0, 1, 0], m);
  const high: Vec = size(up) > 1e-3 ? unit(up) : [0, 0, 1];
  const far = size(out);
  const beside = unit(sub(out, times(high, dot(out, high))), cross(m, high));
  const c = clamp((lowest - on[1]) / Math.max(1e-4, far * high[1]), -1, 1);
  return add(times(high, c), times(beside, Math.sqrt(1 - c * c)));
}

// Her arms, each on the way that it left on.
export function createSolve(her: Shape, arm: Arms): Solve {
  const { figure, W, upper, fore } = her;
  const { most, reachable } = createStretch(her);

  // How the hand is to sit on the forearm. It is turned for the forearm as it will be
  // there, not as it is on the way.
  function bendOf(side: Side, a: Arm, t: number, g: Goal, there: Quat) {
    const arrived = a.wrist.arrived(t);
    const to = (hand: Quat) => limited(side, mul(back(there), hand));
    const goal = g.hand
      ? slerp(a.wristGoal, to(g.hand), arrived)
      : g.lies
        ? slerp(a.wristGoal, to(g.lies.hand), g.lies.much * arrived)
        : a.wristGoal;
    const [x, y, z] = a.wrist.at(t);
    return limited(side, mul(goal, spin([x, y, z])));
  }

  return (side, t, g, shoulder) => {
    const a = arm[side];
    const s = side === "left" ? 1 : -1;
    const bones = (wrist: Vec, pole: Vec): Bones => {
      const elbow = bendAt(shoulder, wrist, add(shoulder, pole), upper, fore);
      return { elbow, ...armTurns(side, shoulder, elbow, wrist) };
    };
    const reached = (v: Vec) =>
      add(shoulder, times(unit(v), reachable(size(v))));

    // Along an arc about the shoulder.
    const [x, y, z, further] = a.path.at(t);
    const off = spin([x, y, z]);
    const to = sub(g.wrist, shoulder);
    const way = turned(off, unit(to));
    const u = a.path.arrived(t);
    let wish = times(way, (size(to) + further) * drawnIn(a.wide, u));
    let wrist = reached(wish);
    const bulge = turned(swing(a.line, unit(to)), a.bulge);
    const pole = turned(about(way, a.elbow.at(t)[0]), turned(off, bulge));
    let is = bones(wrist, pole);
    const bend = bendOf(side, a, t, g, bones(g.wrist, bulge).f);

    // The part that touches is where it belongs, also when the wrist gives
    // less than was asked of it.
    let end = g.wrist;
    const arrived = a.wrist.arrived(t);
    // A pen has to be there to a hair.
    const tries = a.hand.at?.on === "page" ? 8 : 2;
    for (let i = 0; i < tries && a.part; i++) {
      const at = add(end, turned(mul(is.f, bend), a.part.is));
      const more = sub(a.part.belongs, at);
      if (i > 1 && size(more) < 0.001) break;
      end = add(end, more);
      wish = add(wish, times(more, arrived));
      wrist = reached(wish);
      is = bones(wrist, pole);
    }
    // On the way there too, the hand stays outside her.
    const { hand } = a;
    const free = clear(her, side, wrist, mul(is.f, bend), hand, touches(hand));
    if (size(sub(free, wrist)) > 1e-5) {
      const from = sub(free, shoulder);
      wrist =
        size(from) > most
          ? add(shoulder, times(from, most / size(from)))
          : free;
      is = bones(wrist, pole);
    }
    // And above the floor, all of it.
    for (let i = 0; i < 3; i++) {
      const tip = turned(mul(is.f, bend), [figure.reach * s, 0, 0])[1];
      const under = 0.08 * W - wrist[1] - Math.min(0, tip);
      if (under <= 0) break;
      wrist = reached(sub(add(wrist, [0, under, 0]), shoulder));
      is = bones(wrist, pole);
    }
    if (is.elbow[1] < lowest)
      is = bones(wrist, elbowUp(shoulder, is.elbow, wrist));
    return { ...is, bend };
  };
}
