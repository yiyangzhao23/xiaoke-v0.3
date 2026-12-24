// Her legs. A leg goes from her hip to her foot, and one of the two ends is given.
// In the air it is the hip, and the foot is to come to where she means it on the
// floor, wherever her hips really are. Of a leg that stands it is the foot, and her
// hip is to be as high above it as she means. That one is soft: what it has to give
// is foreseen, and by itself it does not hold her against the floor.
//
// How a leg bends between its ends is in way.ts, where a sole is to be in sole.ts.
import type { Flat } from "../../figure/index.ts";
import {
  add,
  back,
  clamp,
  mul,
  slerp,
  sub,
  times,
  turned,
  unspin,
} from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";
import {
  type Aim,
  type Body,
  type Meant,
  heavy,
  quatOf,
  spinBy,
} from "../body/index.ts";
import type { Floor, Muscles, Waist } from "../forces/index.ts";
import { lain, needsAll, standing } from "./sole.ts";
import { type Joints, type Way, between, none } from "./way.ts";

export type Leg = Joints & {
  readonly side: Side;
  readonly out: number; // her own side of her: 1 is her left, -1 her right
  readonly spots: readonly number[]; // of its foot
  readonly knee: readonly number[]; // the spots of its knee
  stands: number; // how much it carries her, with its foot
  kneels: number; // and with its knee
  bears: number; // how much of what carries her is that foot
  further: number; // how far it feels for the floor below where it should be
  // How its three joints are to be turned in the air, and when it stands.
  free: Way;
  firm: Way;
};

export type Legs = {
  readonly legs: readonly Leg[]; // left, right
  // Once a frame: turns the goals of her muscles to where her legs have to be. From
  // is where the floor has to carry her, as she foresaw it last.
  steps(aim: Aim, seconds: number, from: Flat | undefined): void;
  forgets(): void; // how her legs were in the frame before
};

export function createLegs(
  body: Body,
  its: { meant: Meant; floor: Floor; muscles: Muscles; waist: Waist },
): Legs {
  const { figure, parts, spots, tree, weight, partOf } = body;
  const { down, bears } = its.floor;
  const { lies } = its.meant;
  const { goal, rates, under } = its.muscles;

  const legOf = (side: Side): Leg => {
    const [upper, lower, foot] = ["UpperLeg", "LowerLeg", "Foot"].map((l) =>
      partOf(side + l),
    );
    const on = (part: number) =>
      spots.flatMap((s, j) => (s.part === part ? [j] : []));
    return {
      ...{ side, upper, lower, foot },
      out: side === "left" ? 1 : -1,
      ...{ spots: on(foot), knee: on(lower) },
      ...{ stands: 1, kneels: 0, bears: 0.5, further: 0 },
      ...{ free: none, firm: none },
    };
  };
  const legs = [legOf("left"), legOf("right")];

  const carries = (all: readonly number[]) =>
    Math.max(0, ...all.map((j) => (down[j].on ? lies[spots[j].part] : 0)));

  // From the way she means it, over to that one, as much as that.
  function goes(leg: Leg, to: Way, before: Way, much: number, seconds: number) {
    [leg.upper, leg.lower, leg.foot].forEach((i, j) => {
      const turn = slerp(quatOf(goal, i), to.own[j], much);
      for (let k = 0; k < 4; k++) goal[4 * i + k] = turn[k];
      if (!before.own.length) return;
      const r = times(unspin(mul(to.own[j], back(before.own[j]))), 1 / seconds);
      for (let k = 0; k < 3; k++)
        rates[3 * i + k] += (r[k] - rates[3 * i + k]) * much;
    });
  }

  function steps(aim: Aim, seconds: number, from: Flat | undefined) {
    // Where her hips are at the end of the frame.
    const p = add(tree.placeOf(0), times(tree.speedOf(0), seconds));
    const q = mul(spinBy(times(tree.spinOf(0), seconds)), tree.turnOf(0));
    const soon = 1 - Math.exp(-seconds / 0.08);
    const carried = Math.max(
      0.2 * weight * heavy,
      bears.reduce((sum, b) => sum + b, 0),
    );
    for (const leg of legs) {
      const kneels = carries(leg.knee);
      const stands = Math.min(1 - kneels, carries(leg.spots));
      leg.kneels += (kneels - leg.kneels) * soon;
      leg.stands += (stands - leg.stands) * soon;
      const { free, firm } = leg;
      const hip = add(
        p,
        turned(q, sub(parts[leg.upper].at, figure.joint.hips)),
      );
      const high = aim.at[leg.upper][1];
      // Where the floor should be and is not, the foot goes on down to find it.
      const seeks = lies[leg.foot] > 0.5;
      const more = leg.further + 0.4 * seconds;
      leg.further = seeks && stands < 0.1 ? Math.min(0.06, more) : 0;
      const end = sub(aim.at[leg.foot], [0, leg.further, 0]);
      const sole = aim.turn[leg.foot];
      leg.free = between(parts, leg, aim, { hips: q, hip, end, sole });
      // The foot that carries all of her lies flat, also where she means its heel to
      // come up behind her, as long as she needs that part of it.
      const load = leg.spots.reduce((sum, j) => sum + bears[j], 0);
      leg.bears += (load / carried - leg.bears) * soon;
      const lying =
        clamp(4 * leg.bears - 2.6, 0, 1) *
        needsAll(body, its.meant, leg, from, its.waist.reaches);
      const [flat, turn] = lain(body, leg);
      const foot = standing(body, its.meant, leg, aim);
      leg.firm = between(parts, leg, aim, {
        hips: aim.turn[0],
        hip: [hip[0], high, hip[2]],
        end: add(foot, times(sub(flat, foot), lying)),
        sole: slerp(sole, turn, lying),
      });
      goes(leg, leg.free, free, 1 - leg.kneels, seconds);
      goes(leg, leg.firm, firm, leg.stands, seconds);
      for (const i of [leg.upper, leg.lower, leg.foot]) under[i] = leg.stands;
    }
  }
  return {
    ...{ legs, steps },
    forgets() {
      for (const leg of legs) leg.free = leg.firm = none;
    },
  };
}
