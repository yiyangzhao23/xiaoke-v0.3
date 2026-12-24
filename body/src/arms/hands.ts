// Her hands: which of them does what (asks.ts), where each is going and how it gets
// there (going/), and how it moves in each frame (moving/). What a hand has in it is
// in holding/. Here all that is put together, and asked for from outside.
import type { Quat, Vec } from "../maths/index.ts";
import type { Hand, Lies, Side, Touch } from "../score/index.ts";
import type { Life } from "../timing/index.ts";
import type { Shape } from "../figure/index.ts";
import type { Framing } from "../view/index.ts";
import { helps, type Posture } from "../posture/index.ts";
import {
  createPlaces,
  makeArm,
  sides,
  touches,
  touchesOther,
  type Arms,
  type Moment,
  type Places,
} from "./arm/index.ts";
import { createAsks, type Asked } from "./asks.ts";
import { createFollow } from "./follow.ts";
import { createGoals, createLeave, type Hers } from "./going/index.ts";
import { createParts, type Parts } from "./hand/index.ts";
import type { Holding } from "./holding/index.ts";
import { createMoveArm } from "./moving/index.ts";

// What was asked of a hand, for whoever compares it with what she does.
export type Wanted = {
  hand: Hand;
  miss: number; // how far it is from there, in metres
  point?: Vec;
  touch?: Touch;
  there: boolean; // whether it has arrived
};
export type Hands = Pick<Places, "meeting" | "pointOf"> & {
  arm: Arms;
  holding: Holding;
  // What each hand is to do from now on, if it is something else than before.
  take: (t: number, asked: Asked) => void;
  // One frame of both arms. Raise is how far her shoulders are up, in metres.
  move: (
    t: number,
    dt: number,
    bones: Record<string, Quat>,
    raise: number,
  ) => void;
  // Which hand is up, or will be by what is asked: over 0 the left one.
  lifted: (asked?: Asked) => number;
  // Nothing for a hand that nobody has asked for anything.
  wanted: (side: Side) => Wanted | undefined;
  // Which hands are on the floor and carry something of her.
  down: (t: number) => Side[];
  moving: () => boolean;
  // Her body is somewhere else all at once, and her arms with it.
  lay: () => void;
  // What is free takes up a new mood in the next frame.
  refresh: () => void;
};

// Her hands. Lying is how she lies at the moment; cannot is told when a hand does not
// reach its place.
export function createHands(
  her: Shape,
  life: Life,
  framing: Framing,
  posture: Posture,
  makeHolding: (parts: Parts) => Holding,
  lying: () => Lies | "between" | undefined,
  cannot: (id: number, why: string) => void,
): Hands {
  const parts = createParts(her);
  const holding = makeHolding(parts);
  const arm: Arms = {
    left: makeArm(her, "left"),
    right: makeArm(her, "right"),
  };
  const places = createPlaces(her, arm, parts);
  const moment: Moment = { now: 0, frameTime: 1 / 60 };
  const hers: Hers = {
    ...{ her, life, framing, arm, parts, places, holding, moment },
  };
  const goal = createGoals(hers);
  const asks = createAsks(arm, life, holding, lying);
  const leave = createLeave(hers, goal, posture, () => !!lying(), cannot);
  const moveArm = createMoveArm(hers, goal);
  const follow = createFollow(arm, posture);
  // The one that is touched is worked out before the one that touches it.
  let order: Side[] = ["left", "right"];

  return {
    ...{ arm, holding, meeting: places.meeting, pointOf: places.pointOf },
    take(t, asked) {
      moment.now = t;
      const changed = sides.filter((s) => asks.take(s, t, asked));
      for (const s of changed) arm[s].help = helps.map(() => 0);
      const touching = (side: Side) => touchesOther(side, arm[side].hand.at);
      const follows = touching("left") !== touching("right");
      order =
        follows && touching("left") ? ["right", "left"] : ["left", "right"];
      const [first, second] = order;
      if (changed.includes(first)) leave(first, t, arm[first].cue);
      if (follows && changed.length) arm[second].begun = t;
      if (changed.includes(second) || (follows && changed.length))
        leave(second, t, arm[second].cue);
      follow(t);
    },
    move(t, dt, bones, raise) {
      moment.frameTime = dt || 1 / 60;
      for (const side of order) moveArm(side, t, dt, bones, raise);
    },
    lifted(asked = { left: arm.left.cue, right: arm.right.cue }) {
      const up = (side: Side) => {
        const at = asked[side]?.value.at;
        return at && !at.loose ? 1 : 0;
      };
      return up("left") - up("right");
    },
    wanted(side) {
      const { cue, hand, aim, miss, path } = arm[side];
      if (!cue || cue.id < 0) return undefined; // by herself
      // An arm that is stretched only has a direction.
      const to = hand.at?.on === "arm" ? undefined : aim?.belongs;
      return {
        ...{ hand, miss: to ? miss : 0, point: to, touch: touches(hand) },
        there: path.arrived(moment.now) >= 1,
      };
    },
    down: (t) =>
      sides.filter(
        (side) =>
          arm[side].hand.at?.on === "floor" &&
          arm[side].path.arrived(t) >= 1 &&
          arm[side].miss < 0.02,
      ),
    moving: () => sides.some((s) => arm[s].path.arrived(moment.now) < 1),
    lay() {
      for (const s of sides) arm[s].begun = -9;
    },
    refresh() {
      for (const s of sides) arm[s].anew = !arm[s].cue;
    },
  };
}
