// What of her rests on the floor at the moment, and what is going to: standing,
// kneeling, sitting and lying are names for which parts do. The order is in
// order.ts; where her legs are then, in ../ways/.
import { ease, mix } from "../../maths/index.ts";
import { other, type Lies, type Rests, type Side } from "../../score/index.ts";
import { Follow } from "../../timing/index.ts";
import type { Ground } from "../ground/index.ts";
import {
  eachPart,
  knelt,
  onFeet,
  order,
  parts,
  same,
  settled,
  sides,
  sideways,
  type Carried,
  type Part,
  type Phase,
  type Resting,
} from "./order.ts";

// A hand of hers that is to get to one of her legs.
export type Reached = { hand: Side; leg: Side };
export type Rested = {
  // From now on she rests like that, each part when it is its turn.
  rest: (t: number, next: Rests, speed: number) => void;
  lay: (way: Lies) => void; // she lies there, at once
  lasts: (next: Rests) => number; // how long it takes to get there
  reached: (by?: Reached) => void;
  // What is about to be asked for: later() goes by it until it is taken back.
  expect: (next?: Rests) => void;
  // One frame, with how much higher she wants to be, and how she rests in it.
  frame: (t: number, rise: number) => Resting;
  later: () => Resting; // the same when all has come to rest
  is: () => Carried;
  down: (side: Side, t: number) => number; // how far that knee is down at a time
  // She turns, or is about to: gives whether she can.
  turning: (t: number, does: boolean) => boolean;
  // Whether she stands on her feet, so that she can walk.
  up: () => boolean;
  // Whether she is on her way down or up, so that her feet and knees go
  // where they will rest.
  changing: () => boolean;
  // Which way she lies, or that she is on her way down or up.
  lying: () => Lies | "between" | undefined;
  lies: () => { way: Lies; much: number };
  // What carries her at this moment, not what will. Sits: with her feet out to both
  // sides.
  rests: (sits: boolean) => Rests;
};

// How she rests on the floor, on her feet at first; long is the length of a leg.
export function createRests(
  ground: Pick<Ground, "put" | "closed">,
  long: number,
): Rested {
  let to = onFeet;
  let will: Rests | undefined;
  let is = settled(to);
  let plan: Phase[] = [];
  const follows: Record<Part, Follow> = {
    ...{ left: new Follow([0]), right: new Follow([0]) },
    ...{ low: new Follow([0]), sinks: new Follow([0]) },
    ...{ seat: new Follow([0]), out: new Follow([0]), lies: new Follow([0]) },
  };
  const values = () => eachPart((part) => follows[part].value[0]);
  let way: Lies = "back";
  let fold = 1;
  let tilted = fold;
  const tilts = new Follow([fold]);
  // To turn round down there she comes up on her knees, and sits down again.
  const light = new Follow([0]);
  let rounds = false;
  // On one knee the other foot is ahead, and deep down on both feet the right one
  // is behind, so that this knee is the lower one.
  let deep = false;
  const put = (side: Side) =>
    ground.put(side, [
      0,
      to[side] === "foot" && to[other[side]] === "knee"
        ? 0.3 * long
        : deep && side === (fold > 0 ? "right" : "left") && !knelt(to)
          ? -0.2 * long
          : 0,
    ]);
  // She sits so that her legs are where they will lie, or on the side of the hand
  // that is to get to them; and the foot that it goes to is not the one behind.
  let reached: Reached | undefined;
  const folds = (next: Rests) =>
    next.lies
      ? next.lies === "left"
        ? -1
        : 1
      : !reached || (next.seat ? reached.hand : reached.leg) === "left"
        ? 1
        : -1;
  const ordered = (next: Rests) => order(next, { to, is: values(), way });

  function begin(t: number) {
    for (const { part, goal, at, lasts } of plan)
      if (at <= t) {
        if (part === "out" && goal && to.lies) way = to.lies;
        follows[part].aim([goal], t, lasts);
        if (part === "left" || part === "right") put(part);
      }
    plan = plan.filter((p) => p.at > t);
  }
  const heels = () => is.out > 0.5 && way === "back";

  return {
    rest(t, next, speed) {
      if (same(next, to)) return;
      // Her legs change sides while she stands, or while they lie straight.
      const { seat, out } = values();
      if (seat < 0.02 || (next.lies && !sideways(way) && out > 0.98))
        fold = folds(next);
      const pace = 1 / speed ** 0.8;
      plan = ordered(next).map((p) => ({
        ...p,
        at: t + p.at * pace,
        lasts: p.lasts * pace,
      }));
      to = next;
      for (const side of sides)
        if (!plan.some((p) => p.part === side)) put(side);
    },
    lay(down) {
      to = {
        ...{ left: "knee", right: "knee" },
        ...{ seat: down !== "front", lies: down },
      };
      way = down;
      is = settled(to);
      plan = [];
      for (const part of parts) follows[part].aim([is[part]], -99, 0.02);
      for (const side of sides) put(side);
    },
    lasts: (next) =>
      same(next, to)
        ? 0
        : Math.max(0, ...ordered(next).map((p) => p.at + p.lasts)),
    reached: (by) => void (reached = by),
    expect: (next) => void (will = next),
    frame(t, rise) {
      begin(t);
      is = eachPart((part) => follows[part].at(t)[0]);
      const sits = 1 - light.at(t)[0];
      is.sinks *= sits;
      is.seat *= sits;
      const squats =
        rise < (deep ? -1.2 : -1.6) && is.low < 0.3 && ground.closed();
      if (squats !== deep) {
        deep = squats;
        if (deep && !knelt(to)) fold = folds(to);
        for (const side of sides) put(side);
      }
      if (fold !== tilted) tilts.aim([(tilted = fold)], t, 0.6);
      return { ...is, way, fold, tilt: tilts.at(t)[0], still: false };
    },
    later() {
      const next = will ?? to;
      const side = follows.seat.value[0] < 0.02 ? folds(next) : fold;
      return {
        ...settled(next),
        ...{ way: next.lies ?? way, fold: side, tilt: side, still: true },
      };
    },
    is: () => is,
    down(side, t) {
      const next = plan.find((p) => p.part === side);
      return next && next.at < t
        ? mix(
            follows[side].value[0],
            next.goal,
            ease((t - next.at) / next.lasts),
          )
        : follows[side].then(t)[0];
    },
    turning(t, does) {
      if (does !== rounds) light.aim([does ? 1 : 0], t, does ? 0.45 : 0.8);
      rounds = does;
      return is.low < 0.5 || Math.max(is.seat, is.sinks) < 0.3 || is.lies > 0.5;
    },
    up: () => !knelt(to) && is.low < 0.12,
    changing() {
      const goal = settled(to);
      return parts.some(
        (part) => part !== "sinks" && Math.abs(is[part] - goal[part]) > 0.01,
      );
    },
    lying: () =>
      is.lies > 0.6
        ? way
        : is.lies > 0.03 || is.out > 0.05
          ? "between"
          : undefined,
    lies: () => ({ way, much: is.lies }),
    rests: (sits) => ({
      // On her back it is her heels.
      left: is.left > 0.5 && !heels() ? "knee" : "foot",
      right: is.right > 0.5 && !heels() ? "knee" : "foot",
      seat: is.seat > 0.5 || sits,
      ...(is.lies > 0.9 && { lies: way }),
    }),
  };
}
