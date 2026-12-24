// What the floor can give of what she needs. Her weight comes first, and her trunk
// has what is left of it: before she falls, she lets it tip.
import { nearestOn, shared, type Flat } from "../../figure/index.ts";
import { times, type Vec } from "../../maths/index.ts";
import { type Bearing, grip } from "../forces/index.ts";

export type Carried = {
  readonly from: Flat; // where the floor has to carry her for what she needs
  readonly floor: Vec; // the force it gives,
  readonly gives: Vec; // and the moment besides
  readonly shares: readonly Vec[]; // how much of that force each place gives
};

// Needs is the force all of her needs, wishes the moment, at is the middle of her.
export function carriedBy(
  rest: readonly Bearing[],
  at: Vec,
  needs: Vec,
  wishes: Vec,
): Carried {
  const [x, high, z] = at;
  const points = rest.map((s) => s.at);
  // Where it has to carry her for her weight to go that way, the nearest she has to
  // it, and which way that takes her instead.
  const from: Flat = [
    x - (high * needs[0]) / needs[1],
    z - (high * needs[2]) / needs[1],
  ];
  const on = nearestOn(points, from);
  const flat = [0, 1].map(
    (k) => needs[2 * k] + (needs[1] / high) * (from[k] - on[k]),
  );
  const grips = Math.min(
    1,
    (0.8 * grip * needs[1]) / (Math.hypot(...flat) || 1),
  );
  const floor: Vec = [flat[0] * grips, needs[1], flat[1] * grips];
  // And as far as there is room left, for her trunk.
  const bears = nearestOn(points, [
    on[0] + wishes[2] / needs[1],
    on[1] - wishes[0] / needs[1],
  ]);
  const much = rest.map((s) => s.much);
  return {
    from,
    floor,
    gives: [
      needs[1] * (on[1] - bears[1]),
      wishes[1],
      needs[1] * (bears[0] - on[0]),
    ],
    shares: shared(points, much, bears).map((share) => times(floor, share)),
  };
}
