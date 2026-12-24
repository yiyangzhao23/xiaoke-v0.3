// A restoring moment at both hip joints that brings the legs side by side during a
// fall and until she has got up. It is the same on both sides, so it does not turn her.
import {
  add,
  clamp,
  cross,
  dot,
  sub,
  times,
  turned,
  unit,
  type Vec,
} from "../../maths/index.ts";
import type { Aim, Body } from "../body/index.ts";
import type { Leg } from "../legs/index.ts";

const together = 0.6; // the moment, in newton metres for each kilogram

// Applies it for a small step of h seconds. Gathered is how far she has
// come from lying as she fell to lying as she means, 0 to 1.
export function keepTogether(
  { tree, weight }: Body,
  legs: readonly Leg[],
  aim: Aim,
  gathered: number,
  h: number,
): void {
  const u = gathered;
  const side = turned(tree.turnOf(0), [1, 0, 0]);
  const ways = legs.map(({ upper, lower }) =>
    unit(sub(tree.placeOf(lower), tree.placeOf(upper))),
  );
  // How far each leg goes to her left.
  const [a, b] = ways.map((way) => Math.asin(clamp(dot(way, side), -1, 1)));
  // As she means to lie they may be a little apart.
  const [c, d] = legs.map(({ upper, lower }) => {
    const way = unit(sub(aim.at[lower], aim.at[upper]));
    return Math.asin(clamp(dot(way, turned(aim.turn[0], [1, 0, 0])), -1, 1));
  });
  const open = a - b - u * (c - d);
  const most = (1 + 2 * u) * together * weight;
  const K = most / 0.3; // all of it when they are so far apart, in radians
  const D = 0.12 * K;
  const pull = clamp(K * open, -most, most);
  // One before the other they draw together too, until she gathers her legs to rise.
  const [p, q] = ways.map((way) => unit(sub(way, times(side, dot(way, side)))));
  const ahead = Math.atan2(dot(cross(p, q), side), dot(p, q));
  const swing = (1 - u) * clamp(K * ahead, -most, most);
  legs.forEach(({ upper: i }, k) => {
    const about: Vec = unit(cross(ways[k], side));
    const late = sub(tree.spinOf(i), tree.spinOf(0));
    const draws = add(
      times(about, k ? pull : -pull),
      times(side, k ? -swing : swing),
    );
    const m = sub(draws, times(late, D));
    tree.bend(i, ...m, h * (D + (Math.abs(pull) < most ? K * h : 0)));
  });
}
