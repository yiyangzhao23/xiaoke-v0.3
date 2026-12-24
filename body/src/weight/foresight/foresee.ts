// What every joint has to give in a frame, as she really stands: every part is to go
// on as she means it, all of her back to where she means to be, and her trunk upright
// again. The floor carries her only where something of her rests on it. What cannot
// be had from the floor at all, the line at her waist may give.
//
// The sums of it, in this order: course.ts, parts.ts, trunk.ts, carried.ts. Here they
// are put together and handed to her muscles and to the line.
import type { Flat } from "../../figure/index.ts";
import {
  add,
  cross,
  size,
  sub,
  times,
  zero,
  type Vec,
} from "../../maths/index.ts";
import { type Aim, type Body, eases, heavy, legged } from "../body/index.ts";
import type { Floor, Muscles, Waist } from "../forces/index.ts";
import type { Legs } from "../legs/index.ts";
import { carriedBy } from "./carried.ts";
import { type Course, courseOf } from "./course.ts";
import { type Load, type Now, nowOf, relieve } from "./now.ts";
import { type Speeding, speedingOf } from "./parts.ts";
import { type Trunk, rights, trunkOf } from "./trunk.ts";

export type Foresight = {
  // Where the floor has to carry her for her weight to go as she means, as it was
  // when she last rested on something.
  from: Flat | undefined;
  foresee(aim: Aim, was: Aim, seconds: number): void; // once a frame
};

export function createForesight(
  body: Body,
  its: {
    floor: Floor;
    muscles: Muscles;
    waist: Waist;
    legs: Legs;
  },
): Foresight {
  const { names, n, parts, tree, weight, mean } = body;
  const { parent } = tree;
  const { floor, muscles, waist } = its;
  const { strong, tone, effort } = muscles;

  // What moves all parts so: for each of them, and for all of her about her middle.
  function needsOf(
    { middle, arms }: Now,
    { own, turns }: Speeding,
    goes: Course["goes"],
  ) {
    const even = mean(own);
    const load: Load = { force: [], moment: [] };
    const { force, moment } = load;
    let [all, round]: [Vec, Vec] = [zero, zero];
    for (let i = 0; i < n; i++) {
      force[i] = times(add(sub(own[i], even), goes), parts[i].mass);
      moment[i] = add(turns[i], cross(middle[i], force[i]));
      all = add(all, force[i]);
      round = add(round, add(turns[i], cross(arms[i], force[i])));
    }
    return { load, all, round };
  }

  // All of her goes another way than she means by so much (less), and her trunk tips.
  function yields(
    { force, moment }: Load,
    { middle }: Now,
    { along }: Trunk,
    less: Vec,
    tilts: Vec,
  ) {
    for (let i = 0; i < n; i++) {
      const own = cross(tilts, along[i]);
      const f = times(add(less, own), parts[i].mass);
      force[i] = add(force[i], f);
      moment[i] = add(moment[i], cross(middle[i], f));
      if (!legged(names[i]))
        moment[i] = add(moment[i], times(tilts, parts[i].across));
    }
  }

  // Each joint holds all that hangs on it, from the ends to her hips.
  function handOn({ force, moment }: Load, { at }: Now) {
    for (let i = n - 1; i > 0; i--) {
      const p = parent[i];
      const arm = sub(at[i], at[p]);
      force[p] = add(force[p], force[i]);
      moment[p] = add(moment[p], add(moment[i], cross(arm, force[i])));
      const most = Math.min(1, (strong[i] * tone[i]) / (size(moment[i]) || 1));
      for (let k = 0; k < 3; k++) effort[3 * i + k] = moment[i][k] * most;
    }
    waist.helps = { force: force[0], moment: moment[0] };
  }

  const foresight: Foresight = {
    from: undefined,
    foresee(aim, was, seconds) {
      const now = nowOf(body);
      const { goes, home } = courseOf(now, aim, was, seconds);
      const { legs } = its.legs;
      const by = { tone, legs, home };
      const speeding = speedingOf(body, now, aim, was, seconds, by);
      const { load, all, round } = needsOf(now, speeding, goes);
      const trunk = trunkOf(body, now);
      const wishes = add(round, trunk.takes(rights(body, aim, was)));

      const rest = floor.resting();
      let [given, gives]: [Vec, Vec] = [zero, zero]; // by the floor
      if (all[1] > 0.05 * weight * heavy && rest.length) {
        const carried = carriedBy(rest, now.is.at, all, wishes);
        ({ floor: given, gives, from: foresight.from } = carried);
        carried.shares.forEach((f, k) => {
          const { part, at: spot } = rest[k];
          const arm = sub([spot[0], 0, spot[1]], now.at[part]);
          relieve(load, part, arm, f);
        });
      }
      // What is missing the line gives, as far as it can; and as for the rest, all
      // of her goes another way than she means.
      const lacks = sub(all, given);
      const pulls = Math.min(1, waist.most.force / (size(lacks) || 1));
      const less = times(lacks, (pulls - 1) / weight);
      const short = sub(wishes, gives);
      const held = Math.min(1, waist.most.moment / (size(short) || 1));
      const has = add(gives, times(short, held));
      const tilts = eases(trunk.tilts(sub(has, round)), 60);
      yields(load, now, trunk, less, tilts);
      handOn(load, now);
    },
  };
  return foresight;
}
