// Sends a hand on its way, from where it is and as fast as it moves. First the rest of
// her (help.ts), then where the arm will be (plan.ts), then the way there (round.ts);
// here that becomes movements in time. How they are carried out: ../moving/.
import {
  about,
  clamp,
  dot,
  mix,
  mul,
  back,
  size,
  spin,
  sub,
  swing,
  turned,
  unit,
  unspin,
  type Vec,
} from "../../maths/index.ts";
import type { Hand, Side } from "../../score/index.ts";
import type { Cue } from "../../timing/index.ts";
import type { Posture } from "../../posture/index.ts";
import { createStretch, type Arm, type Was } from "../arm/index.ts";
import type { Goals, Hers } from "./goal.ts";
import { createHelps } from "./help.ts";
import { createPlan } from "./plan.ts";
import { elbowAt, wayRound } from "./round.ts";

// Off with that hand, for its cue or, without one, back to where it hangs.
export type Leave = (side: Side, t: number, cue?: Cue<Hand>) => void;

// Fingers that nothing is said about, for a hand that does something and one that
// hangs: thumb to little finger, then fan, pinch, hook and opposed.
const loose = [0.85, 0.86, 0.8, 0.76, 0.72, 0.35, 0, 0, 0];
const hung = [0.62, 0.8, 0.72, 0.66, 0.62, 0.15, 0, 0, 0];
function fingersOf({ fingers: shape }: Hand, cue?: Cue<Hand>) {
  if (!shape) return cue ? loose : hung;
  const { straight, fan, pinch, hook, opposed } = shape;
  return [...straight, fan, pinch, hook, opposed];
}

// Sends hands on their way. Cannot is told when one does not reach its place.
export function createLeave(
  hers: Hers,
  goal: Goals,
  posture: Posture,
  lies: () => boolean,
  cannot: (id: number, why: string) => void,
): Leave {
  const { her, arm, places, moment } = hers;
  const { W, body } = her;
  const { wished } = createStretch(her);
  const plan = createPlan(her, arm, goal);
  const { needed, bring } = createHelps(her, arm, posture, places, lies);
  // How fast each number goes that was that much one frame ago.
  const rate = (now0: number[], then: number[]) => {
    const dt = Math.max(1 / 240, moment.frameTime);
    return now0.map((v, i) => clamp((v - then[i]) / dt, -12, 12));
  };
  type Soft = { beyond: number; tail: number };

  // The elbow turns about the line from the shoulder to the hand, and that
  // line is carried along the same arc as the hand. So it cannot flip.
  function elbowLeaves(
    a: Arm,
    t: number,
    to: { n: Vec; elbow: number; offset: (from: Vec) => number[] },
    soft: Soft,
  ) {
    const [is, was] = a.was;
    const pole = turned(swing(a.line, to.n), a.bulge);
    const swung = (then: Was) => {
      const [x, y, z] = to.offset(then.wrist);
      return elbowAt(then, a.root, turned(spin([x, y, z]), pole));
    };
    const e1 = to.elbow;
    const e0 = swung(was) + e1 - swung(is);
    const pace = Math.abs(e1 - e0) > 1 ? [0] : rate([e1], [e0]);
    a.elbow.leave([e1], pace, t, a.travel * 0.95, soft);
  }
  // The hand follows the arm, and the fingers follow the hand.
  function handLeaves(
    a: Arm,
    t: number,
    cue: Cue<Hand> | undefined,
    soft: Soft,
  ) {
    const f = a.feel;
    const [is, was] = a.was;
    const w1 = unspin(mul(back(a.wristGoal), is.bend));
    const w0 = unspin(mul(back(a.wristGoal), was.bend));
    const wrap = size(sub(w1, w0)) > 1 ? w1 : w0;
    a.wrist.leave([...w1], rate([...w1], [...wrap]), t, a.travel * 1.02, {
      ...soft,
      wait: 0.05 * Math.min(1.6, f.soft) * Math.min(1, a.travel / 0.5),
    });
    a.fingers.aim(fingersOf(a.hand, cue), t, a.travel * 0.8, {
      ...{ wait: a.travel * 0.22, beyond: 0.03 * f.life, tail: 0.15 * f.soft },
    });
  }

  return (side, t, cue) => {
    const a = arm[side];
    const f = a.feel;
    // First the rest of her: the arm is planned for the way she will stand.
    const saved = { ...body };
    const { much, moves } = bring(side, t);
    const shoulder = moves ? places.shoulderOf(side) : a.root;
    const g = plan(side, t, shoulder);
    const stands = { ...body };
    // It leaves from the way she stands now.
    Object.assign(body, saved);
    const { short, root, turn } = a;
    const goes = moves ? goal(side, t, true) : g;
    a.turn = turn;
    const [is, was] = a.was;
    const to = sub(goes.wrist, root);
    const n = unit(to);
    a.wide = Math.acos(clamp(dot(n, unit(sub(is.wrist, root))), -1, 1));
    const end = { ...goes, shoulder: root };
    const then = moves ? { ...g, shoulder } : end;
    const way = wayRound(her, side, a, end, then, stands);
    // Near the end of its reach a small step is a long wish: it leaves with the
    // speed it has, not with the speed of the wish.
    const long = size(sub(is.wrist, root));
    const longer = wished(long) - long;
    const offset = (from: Vec) => {
      const v = sub(from, root);
      const q = mul(swing(n, unit(v)), about(n, way.over));
      return [...unspin(q), size(v) + longer - size(to)];
    };
    // As long as what goes furthest needs.
    const far = Math.max(size(sub(is.wrist, g.wrist)), way.far);
    a.travel =
      cue?.travel ??
      ((0.3 + 0.42 * Math.min(1.4, far / 0.75)) *
        mix(0.9, 1.1, a.vary) *
        (cue ? 1 : 1.25) *
        (1 + 0.5 * much)) /
        f.speed;
    posture.help(needed(), t, a.travel);
    const soft = { beyond: cue ? 0.035 * f.life : 0.015, tail: 0.22 * f.soft };
    const here = offset(is.wrist);
    a.path.leave(here, rate(here, offset(was.wrist)), t, a.travel, soft);
    elbowLeaves(a, t, { n, elbow: way.elbow, offset }, soft);
    handLeaves(a, t, cue, soft);
    if (!cue) return;
    // Lifting something starts in the knees.
    const lift = clamp((g.wrist[1] - is.wrist[1]) / 0.6, 0, 1);
    posture.push(0.085 * lift * f.life * f.size);
    if (short > 0.12 * W)
      cannot(cue.id, `her ${side} hand does not reach that far`);
  };
}
