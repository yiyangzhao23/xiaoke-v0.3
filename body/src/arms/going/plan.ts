// Works out where an arm will be when its hand is there, before it leaves: its elbow,
// what the wrist cannot give, and how near to her a place in the open air is taken.
import {
  across,
  back,
  mul,
  size,
  still,
  sub,
  unit,
  unspin,
  type Vec,
} from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";
import type { Shape } from "../../figure/index.ts";
import {
  armTurns,
  comfortable,
  hanging,
  limited,
  type Arms,
} from "../arm/index.ts";
import type { Goal, Goals } from "./goal.ts";

// Plans the arm for a shoulder that is there, and gives where its hand will be.
export type Plan = (side: Side, t: number, shoulder: Vec) => Goal;

// Writes the plan of an arm into its state.
export function createPlan(her: Shape, arm: Arms, goal: Goals): Plan {
  // How the arm would do it, so near, and what the wrist cannot give.
  function attempt(side: Side, t: number, shoulder: Vec, nearer: number) {
    const a = arm[side];
    a.nearer = nearer;
    a.give = still;
    let g = goal(side, t, true);
    const wanted = g.hand;
    const hint = a.hand.elbow ?? a.hand.at?.elbow;
    let elbow = comfortable(her, side, shoulder, g.wrist, wanted, hint);
    for (let i = 0; i < 3 && g.hand; i++) {
      const { f: along } = armTurns(side, shoulder, elbow, g.wrist);
      const can = mul(along, limited(side, mul(back(along), g.hand)));
      if (size(unspin(mul(can, back(g.hand)))) < 0.02) break;
      a.give = mul(mul(can, back(g.hand)), a.give);
      g = goal(side, t, true);
      elbow = comfortable(her, side, shoulder, g.wrist, wanted, hint);
    }
    const { give, turn } = a;
    const lost = size(unspin(give)) + 0.7 * Math.abs(Math.log(nearer));
    return { g, elbow, nearer, give, turn, lost };
  }
  return (side, t, shoulder) => {
    const a = arm[side];
    // In the open air how the hand is held matters more than how far out.
    let best = attempt(side, t, shoulder, 1);
    if (a.hand.at?.free && best.lost > 0.2)
      for (const k of [0.75, 0.55]) {
        const other = attempt(side, t, shoulder, k);
        if (other.lost < best.lost) best = other;
      }
    const { g, elbow, nearer, give, turn } = best;
    Object.assign(a, { nearer, give, turn });
    const { f: fore } = armTurns(side, shoulder, elbow, g.wrist);
    a.goal = g.hand && { wrist: g.wrist, hand: g.hand, elbow, fore };
    a.line = unit(sub(g.wrist, shoulder));
    a.bulge = unit(across(sub(elbow, shoulder), a.line), [0, 0, -1]);
    a.wristGoal = g.hand
      ? limited(side, mul(back(fore), g.hand))
      : hanging(side);
    return g;
  };
}
