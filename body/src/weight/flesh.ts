// Her body as it really is: it has weight, it rests on the floor, and muscles
// move it. What motion works out is how she means to be; this is what comes of
// it. A frame goes in and a frame comes out.
//
// She knows her own weight. For what she means to do she works out beforehand
// what every joint has to give (foresight/), so soft muscles are enough to be exact.
// What she has not foreseen, a foot that comes down too early, the softness takes up.
//
// Here is only the order of a frame. Its parts:
//   body/       what she is made of, and how she means to be
//   mechanics/  how parts with weight move
//   legs/       where her legs have to be
//   foresight/  what every joint has to give
//   forces/     what acts on her in every small step: muscles, line, floor
//   balance/    whether she has to step or falls, and how she falls
import type { Figure } from "../figure/index.ts";
import { size, sub, times, type Quat, type Vec } from "../maths/index.ts";
import type { Frame } from "../motion/index.ts";
import type { Caught } from "../score/index.ts";
import { type Strayed, createBalance, createFall } from "./balance/index.ts";
import {
  type Aim,
  type Body,
  type Clock,
  type Meant,
  aimOf,
  createBody,
  createMeant,
  standsStill,
} from "./body/index.ts";
import {
  type Floor,
  type Line,
  createFloor,
  createMuscles,
  createWaist,
} from "./forces/index.ts";
import { createForesight } from "./foresight/index.ts";
import { createLegs } from "./legs/index.ts";
import { shownAs } from "./shown.ts";

export type Flesh = {
  // One frame on, so many seconds after the last one.
  step(frame: Frame, seconds: number): Frame;
  readonly line: Line; // how much the line at her waist may pull
  reaches(): number; // so far past her feet it can hold her, metres
  glides(): number; // whether nothing carries her because she glides, 0 to 1
  // An impulse on the middle of a part, in newton seconds. For tests of her balance;
  // nothing in the program calls it.
  disturb(on: string, by: Vec): void;
  // ---- what motion has to know afterwards
  strays(): Strayed | undefined; // her weight is here, the plan has to go on from it
  steps(): Caught | undefined; // a foot has to come down there, or she falls
  topples(): boolean; // no step helped, and she has let go
  lying(): { p: Vec; q: Quat } | undefined; // she lies still now, her hips are here
  // For checks: what may be read and set from outside.
  inspect(): Pick<Body, "tree"> &
    Pick<Meant, "meant" | "lies"> &
    Pick<Floor, "down"> & { floor: Floor["act"] };
};

// Rate is how many steps she takes in a second.
export function createFlesh(figure: Figure, rate = 240): Flesh {
  const clock: Clock = { time: 0 };
  const body = createBody(figure);
  const { tree } = body;
  const meant = createMeant(body);
  const floor = createFloor(body, meant);
  const muscles = createMuscles(body);
  const waist = createWaist(body);
  const acting = { clock, meant, floor, muscles, waist };
  const legs = createLegs(body, acting);
  const foresight = createForesight(body, { ...acting, legs });
  const balance = createBalance(body, { ...acting, legs });
  const fall = createFall(body, { ...acting, legs, foresight, balance });

  let aim: Aim | undefined; // how she means to be,
  let was: Aim | undefined; // and in the frame before

  // From disturb, for the next small step.
  let impulse: { readonly part: number; readonly by: Vec } | undefined;

  // She is as she means to be, at once and at rest.
  function settle(next: Aim) {
    was = aim = standsStill(next);
    for (let i = 0; i < body.n; i++)
      for (let k = 0; k < 4; k++) tree.turn[4 * i + k] = aim.turn[i][k];
    for (let k = 0; k < 3; k++) {
      tree.at[k] = aim.at[0][k];
      tree.speed[k] = 0;
    }
    tree.spin.fill(0);
    tree.place();
    meant.rests(aim, 1e9);
    floor.starts();
    muscles.starts(aim);
    legs.forgets();
  }

  // All of it acts in the middle of a step and holds until its end, so it looks
  // that much ahead.
  function small(aim: Aim, was: Aim, then: number, h: number) {
    tree.begin(h);
    muscles.act(then, h, fall.loose());
    if (fall.topples()) fall.keeps(aim, h);
    else waist.act(aim, was, then, h);
    floor.act(h);
    if (impulse) {
      const { part, by } = impulse;
      tree.pull(part, ...tree.midOf(part), ...times(by, 1 / h), 0);
      impulse = undefined;
    }
    tree.go();
    clock.time += h;
    muscles.spare();
    if (!fall.topples()) waist.spare(h);
  }

  function step(frame: Frame, seconds: number): Frame {
    if (seconds < 1e-4 && aim) return shownAs(body, frame, aim); // the same moment
    muscles.tones(frame.tone);
    const next = aimOf(body, frame, seconds, was);
    const far = () => size(sub(next.at[0], tree.placeOf(0))) > 1;
    if (!was || seconds > 0.25 || (!fall.topples() && far())) {
      settle(next);
      return frame;
    }
    aim = next;
    if (balance.jumped()) {
      const { at, goes } = tree.whole();
      was = { ...was, whole: at, goes };
      const { moves, swing, spin } = was;
      aim = { ...aim, moves, swing, spin };
    }
    meant.rests(aim, seconds);
    muscles.follows(aim, was, seconds);
    fall.begins(seconds);
    if (fall.topples()) fall.drops(aim, seconds);
    else {
      legs.steps(aim, seconds, foresight.from);
      foresight.foresee(aim, was, seconds);
    }
    muscles.goesShort();
    waist.follows(aim, was, seconds);
    const steps = Math.max(1, Math.ceil(seconds * rate - 1e-6));
    for (let k = 1; k <= steps; k++)
      small(aim, was, (k + 0.5) / steps, seconds / steps);
    tree.place();
    was = aim;
    return shownAs(body, frame, aim);
  }

  const standing = () => (fall.topples() ? undefined : aim);

  return {
    step,
    line: waist.most,
    ...{ reaches: waist.reaches, glides: meant.glides },
    disturb(on, by) {
      impulse = { part: body.partOf(on), by };
    },
    strays: () => balance.strays(standing()),
    steps: () => balance.steps(standing()),
    ...{ topples: fall.topples, lying: fall.lying },
    inspect: () => ({
      ...{ tree, down: floor.down, floor: floor.act },
      ...{ meant: meant.meant, lies: meant.lies },
    }),
  };
}
