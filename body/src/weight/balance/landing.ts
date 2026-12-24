// Where a foot has to come down so that she does not fall: under where her weight
// will be, on its own side of the foot that stays, as far as a leg reaches.
import { nearestOn, type Flat } from "../../figure/index.ts";
import { turned, unit, vec } from "../../maths/index.ts";
import type { Caught } from "../../score/index.ts";
import type { Body } from "../body/index.ts";
import type { Leg } from "../legs/index.ts";

const apart = 0.05; // so far to its own side of her weight she sets a foot, in legs

/** Where her weight is and how fast it goes, and what that comes to. */
export type Going = {
  readonly is: Flat;
  readonly goes: Flat;
  readonly soon: number; // seconds in which what is off balance grows by e
  readonly to: Flat; // where it would come to rest
};
export type Landing = {
  readonly asks: Caught;
  readonly cost: number; // how bad that is: too short, and far for the foot
};

// The leg steps, the other one stays: on is what of that is down. Lasts is how many
// seconds are left for the step.
export function landingOf(
  { tree, long }: Body,
  leg: Leg,
  other: Leg,
  on: Flat[],
  { is, goes, soon, to }: Going,
  lasts: number,
): Landing {
  const side = turned(tree.turnOf(0), [1, 0, 0]);
  const [ax, , az] = unit(vec((k) => (k === 1 ? 0 : side[k])));
  const { out } = leg;
  const from = nearestOn(on, to);
  // It has her weight a moment after it is down.
  const grows = Math.exp((lasts + 0.08) / soon);
  const lands = [0, 1].map((k) => from[k] + (to[k] - from[k]) * grows);
  // Its sole reaches further ahead of the ankle than behind it.
  const goal: Flat = [
    lands[0] + apart * long * out * ax + 0.035 * long * az,
    lands[1] + apart * long * out * az - 0.035 * long * ax,
  ];
  const stays = tree.placeOf(other.foot);
  let foot: Flat = goal;
  const beside = out * (ax * (foot[0] - stays[0]) + az * (foot[1] - stays[2]));
  const more = Math.max(0, 0.13 * long - beside) * out;
  foot = [foot[0] + more * ax, foot[1] + more * az];
  const way = less(foot, is);
  const reach = Math.min(1, (0.55 * long) / Math.hypot(...way));
  foot = [is[0] + way[0] * reach, is[1] + way[1] * reach];
  const at = tree.placeOf(leg.foot);
  const short = Math.hypot(...less(foot, goal)); // by how much it is not enough
  return {
    cost: 3 * short + Math.hypot(foot[0] - at[0], foot[1] - at[2]),
    asks: { side: leg.side, foot, from, soon, left: lasts, is, goes },
  };
}

const less = (a: Flat, b: Flat): Flat => [a[0] - b[0], a[1] - b[1]];
