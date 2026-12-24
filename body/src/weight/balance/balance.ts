// What she tells motion when her weight is not where she means it: that the plan has
// to go on from where she really is (strays), and where she has to have a foot in a
// moment, or she falls (steps). What happens when that does not help is in fall.ts.
import { nearestOn, type Flat } from "../../figure/index.ts";
import type { Caught } from "../../score/index.ts";
import {
  type Aim,
  type Body,
  type Clock,
  type Meant,
  heavy,
} from "../body/index.ts";
import type { Waist } from "../forces/index.ts";
import type { Leg, Legs } from "../legs/index.ts";
import { type Going, type Landing, landingOf } from "./landing.ts";

const stepTime = 0.24; // how long a foot takes to get somewhere in a hurry

/** Where her weight is and how fast it goes, seen from above. */
export type Strayed = { readonly at: Flat; readonly goes: Flat };

export type Balance = {
  readonly caught: number; // when she last had to catch herself, by the clock
  // Where her weight really is and how fast it goes, if that is no longer where the
  // plan has it: the plan goes on from there.
  strays(aim: Aim | undefined): Strayed | undefined;
  // Whether the plan has begun anew since this was last asked.
  jumped(): boolean;
  // The step that has to be made now. On her knees, or in the air, no foot can help.
  steps(aim: Aim | undefined): Caught | undefined;
  forgets(): void; // the step she was about to make
};

export function createBalance(
  body: Body,
  its: { clock: Clock; meant: Meant; waist: Waist; legs: Legs },
): Balance {
  const { tree, spots, spotAt } = body;
  const { clock, waist } = its;
  const { meant } = its.meant;
  const { legs } = its.legs;
  let caught = -9;
  let jumps = false;
  // The foot that is on its way, and until when.
  let hurry: { readonly leg: Leg; readonly until: number } | undefined;

  const soonOf = (high: number) => Math.sqrt(Math.max(0.1, high) / heavy);

  function strays(aim: Aim | undefined): Strayed | undefined {
    if (!aim?.law) return;
    const { at, goes } = tree.whole();
    const soon = soonOf(at[1]);
    const { whole, goes: pace } = aim;
    const far = [0, 2].map(
      (k) => at[k] - whole[k] + soon * (goes[k] - pace[k]),
    );
    // The line at her waist brings her back from a part of what it can hold.
    if (Math.hypot(...far) < 0.025 + waist.reaches() / 4) return;
    jumps = true;
    caught = clock.time;
    const { off } = aim.law;
    return { at: [at[0] - off[0], at[2] - off[1]], goes: [goes[0], goes[2]] };
  }

  // What a foot can bear with: all of it, if it is down or as good as.
  function bearsWith(leg: Leg): Flat[] {
    const all = leg.spots.map((j) => {
      const [x, y, z] = spotAt(j);
      return [x, z, y - spots[j].r];
    });
    return Math.min(...all.map((p) => p[2])) < 0.03
      ? all.map(([x, z]): Flat => [x, z])
      : [];
  }

  // Her weight goes on away from what carries her, the quicker the further it is off.
  function steps(aim: Aim | undefined): Caught | undefined {
    if (!aim?.law) return void (hurry = undefined);
    const { at, goes } = tree.whole();
    const soon = soonOf(at[1]);
    const to: Flat = [at[0] + soon * goes[0], at[2] + soon * goes[2]];
    const going: Going = {
      is: [at[0], at[2]],
      goes: [goes[0], goes[2]],
      ...{ soon, to },
    };
    if (hurry && clock.time >= hurry.until) hurry = undefined;
    const under = legs.map(bearsWith);
    const step = (leg: Leg): Landing | undefined => {
      const other = 1 - legs.indexOf(leg);
      if (!under[other].length) return;
      const lasts = hurry ? hurry.until - clock.time : stepTime;
      return landingOf(body, leg, legs[other], under[other], going, lasts);
    };
    // In the last moment it goes down where it is.
    if (hurry)
      return hurry.until - clock.time < 0.1 ? undefined : step(hurry.leg)?.asks;
    // One that is in the air already is the one that goes there.
    const lifted = legs.filter((leg) =>
      leg.spots.every((j) => meant[j].low > 0.012),
    );
    const may = lifted.length === 1 ? lifted : legs;
    const all = under.flat();
    if (!all.length) return;
    const p = nearestOn(all, to);
    if (Math.hypot(to[0] - p[0], to[1] - p[1]) < 0.01 + waist.reaches()) return;
    const [best] = may
      .flatMap((leg) => {
        const landing = step(leg);
        return landing ? [{ leg, landing }] : [];
      })
      .sort((a, b) => a.landing.cost - b.landing.cost);
    if (!best) return;
    caught = clock.time;
    hurry = { leg: best.leg, until: clock.time + stepTime };
    return best.landing.asks;
  }

  return {
    get caught() {
      return caught;
    },
    ...{ strays, steps },
    jumped() {
      const did = jumps;
      jumps = false;
      return did;
    },
    forgets() {
      hurry = undefined;
    },
  };
}
