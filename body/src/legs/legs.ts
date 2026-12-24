// What carries her, and her legs. A foot, a knee or her seat rests on the floor;
// standing, kneeling and sitting are names for which of them do (rests/, ways/). Two
// laws give all the rest: the middle of her mass is over what carries her (weight/),
// and her hips are as high as her legs allow and she wants.
import {
  add,
  between,
  degree,
  mul,
  slerp,
  type Quat,
  type Vec,
} from "../maths/index.ts";
import type { Rests } from "../score/index.ts";
import type { Shape } from "../figure/index.ts";
import type { Ground } from "./ground/index.ts";
import { createLimbs } from "./limbs.ts";
import { createRests, type Rested, type Resting } from "./rests/index.ts";
import {
  createKneeling,
  createLying,
  createStanding,
  measure,
  type Goal,
  type Hips,
} from "./ways/index.ts";
import {
  createBalance,
  createMass,
  type Balance,
  type Falls,
  type Weighed,
} from "./weight/index.ts";

export type Legs = Omit<Rested, "frame" | "later" | "is" | "down" | "rests"> &
  Pick<Balance, "is" | "helped"> & {
    // One frame, with what is asked of her hips.
    frame: (t: number, dt: number, h: Hips) => void;
    // How she will be when all has come to rest: her body is put there.
    then: (h: Hips) => void;
    // How each bone of her legs is turned against the one above it.
    turns: Record<string, Quat>;
    // What carries her at this moment, not what will.
    rests: () => Rests;
    low: () => number; // how far she is down on her knees, 0 to 1
    // Where her weight is by its law, how fast it goes and what carries it; and
    // nothing in the air, or when her knees or her seat say where she is.
    weight: () => Falls | undefined;
  };

// Her legs, on the ground that is there and for what she weighs.
export function createLegs(her: Shape, ground: Ground, weight: Weighed): Legs {
  const { J, W, body } = her;
  const measures = measure(her);
  const { long, kneeHigh } = measures;
  const rests = createRests(ground, long);
  const mass = createMass(her, weight);
  const balance = createBalance(her, ground, mass, rests.down);
  const lying = createLying(her, measures);
  const kneeling = createKneeling(her, ground, measures);
  const standing = createStanding(her, ground, kneeling, measures);
  const limbs = createLimbs(her, ground, { standing, kneeling, lying });

  // Where her hips can be, if they would like to be over p: on her feet, on her
  // knees or lying, as far as she is in each of them.
  function hipsAt(c: Resting, h: Hips, p: Vec): Vec {
    const stands = standing.hips(c, h, p);
    if (!c.low) return [p[0], stands, p[2]];
    const { at, knee } = kneeling.hips(c, h, p, stands);
    return between(at, lying.hips(c, knee), c.lies);
  }
  // Her hips as they are asked for, turned and bent as far as she lies.
  function laid(h: Hips, c: Resting): Hips {
    if (!c.lies) return h;
    const { turn, lean, side } = lying.trunk(c.way);
    return {
      ...h,
      turn: slerp(h.turn, mul(turn, h.turn), c.lies),
      trunk: () => h.trunk(lean * c.lies, side * c.lies),
    };
  }
  // Puts her hips, her trunk and her legs so that her weight is over the goal: a
  // few tries, each from where the last one has it.
  function place(
    asked: Hips,
    c: Resting,
    goal: readonly number[],
    leads: number,
  ) {
    const h = laid(asked, c);
    // Hips that go out to a side take her weight there.
    // On her hands her weight is between them and her knees.
    const fore = 0.3 * long * Math.sin(h.bow * degree) * c.low;
    const [x, z] = [goal[0] + h.bias + W * h.hips, goal[1] + fore];
    const over: Goal = { x, leads };
    let p: Vec = [x, J.hips[1], z - mass.ahead];
    for (let i = 0; i < 4; i++) {
      body.hips = { p: hipsAt(c, h, p), q: h.turn };
      h.trunk();
      limbs.place(c, h, over);
      // No knee goes into the floor on its way.
      const knee = Math.min(body.leftLowerLeg.p[1], body.rightLowerLeg.p[1]);
      if (c.low > 0 && knee < kneeHigh) {
        const { p: at, q } = body.hips;
        body.hips = { p: add(at, [0, kneeHigh - knee, 0]), q };
        h.trunk();
        limbs.place(c, h, over);
      }
      if (i === 3) break;
      const is = mass.middle();
      const { p: at } = body.hips;
      p = [at[0] + (x - is[0]) / 0.8, 0, at[2] + (z - is[2]) / 0.8];
    }
  }

  const { rest, lay, lasts, reached, expect } = rests;
  const { turning, up, changing, lying: lies, lies: much } = rests;
  return {
    ...{ rest, lay, lasts, reached, expect, turning, up, changing },
    ...{ lying: lies, lies: much, turns: limbs.turns },
    ...{ is: balance.is, helped: balance.helped },
    rests: () => rests.rests(standing.sits() > 0.5),
    low: () => rests.is().low,
    weight: () =>
      rests.is().low < 0.02 && standing.sits() < 0.5 && balance.falls.on
        ? balance.falls
        : undefined,
    frame(t, dt, h) {
      const c = rests.frame(t, h.rise);
      standing.frame(dt);
      mass.weighArms(dt);
      const { at, leads } = balance.frame(t, dt, h, c);
      place(h, c, at, leads);
    },
    then(h) {
      const c = rests.later();
      place(h, c, balance.rest(c, h), 0);
    },
  };
}
