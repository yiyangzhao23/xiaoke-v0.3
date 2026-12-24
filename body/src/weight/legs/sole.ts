// Where the foot of a leg that stands is to be: as it came down, or flat on the
// floor when it has to carry all of her.
import { nearestOn, type Flat } from "../../figure/index.ts";
import {
  add,
  clamp,
  mul,
  sub,
  swing,
  times,
  turned,
  unit,
  zero,
  type Quat,
  type Vec,
} from "../../maths/index.ts";
import type { Aim, Body, Meant } from "../body/index.ts";

/** A foot: its part, and which spots are on it. */
type Foot = { readonly foot: number; readonly spots: readonly number[] };

// What of its sole she means to have on the floor stays where it is, and the rest
// turns about that.
export function standing(
  { tree, spotAt }: Body,
  { meant }: Meant,
  leg: Foot,
  aim: Aim,
): Vec {
  let [to, is, all]: [Vec, Vec, number] = [zero, zero, 1e-6];
  for (const j of leg.spots) {
    const much = clamp(1 - meant[j].low / 0.01, 0, 1);
    to = add(to, times(meant[j].at, much));
    is = add(is, times(spotAt(j), much));
    all += much;
  }
  if (all < 0.5) return tree.placeOf(leg.foot);
  const [x, , z] = times(sub(is, to), 1 / all);
  return add(aim.at[leg.foot], [x, 0, z]);
}

// The same foot flat on the floor, turned down about what of it is down now.
export function lain(
  { tree, parts, spots, spotAt }: Body,
  { foot, spots: all }: Foot,
): [Vec, Quat] {
  const is = tree.turnOf(foot);
  const turn = mul(swing(unit(turned(is, [0, 1, 0])), [0, 1, 0]), is);
  let [at, much]: [Vec, number] = [zero, 0];
  const low = Math.min(...all.map((j) => spotAt(j)[1] - spots[j].r));
  for (const j of all) {
    const p = spotAt(j);
    const w = clamp(1.5 - (p[1] - spots[j].r - low) / 0.01, 0, 1);
    at = add(at, times(sub(p, turned(turn, spots[j].at)), w));
    much += w;
  }
  const [x, , z] = times(at, 1 / much);
  return [[x, parts[foot].at[1], z], turn];
}

// Whether the place where the floor has to carry her (from) is off what she means
// to have down of that sole, and further than the line at her waist can hold her
// (reach): 0 to 1.
export function needsAll(
  { flatAt }: Body,
  { meant }: Meant,
  leg: Foot,
  from: Flat | undefined,
  reach: () => number,
): number {
  const on = leg.spots.filter((j) => meant[j].low < 0.005);
  if (!from || !on.length) return 0;
  const [x, z] = nearestOn(on.map(flatAt), from);
  const off = Math.hypot(from[0] - x, from[1] - z);
  return clamp((off - reach()) / 0.02, 0, 1);
}
