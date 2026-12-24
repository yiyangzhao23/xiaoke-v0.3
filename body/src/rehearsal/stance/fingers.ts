// The shape her fingers show, from how their joints are turned.
import { fingerTurns } from "../../arms/index.ts";
import { shapes } from "../../language/index.ts";
import {
  back,
  degree,
  mul,
  size,
  unspin,
  type Quat,
} from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";
import type { Stand } from "./stand.ts";

// A hand has a shape when its finger joints are turned as in that shape,
// within so many degrees.
const shaped = 14;

/** A shape as it is known here: its word, and the turns of each joint in it. */
export type Shape = {
  zh: string;
  both: boolean; // it needs both hands
  loose: boolean; // relaxed, which is not worth a word
  each: Record<Side, Record<string, Quat>>;
};
// Of shapes that look the same it is the common one.
const known: Shape[] = [...shapes]
  .sort((a, b) => Number(a.rare) - Number(b.rare))
  .map(({ zh, name, fingers: f }) => {
    const turns = (side: Side) =>
      fingerTurns(
        side,
        f.straight.map((v) => 1 - v),
        [f.fan, f.pinch, f.hook, f.opposed],
      );
    const each = { left: turns("left"), right: turns("right") };
    return { zh, both: !!f.meets, loose: name === "soft", each };
  });

/** The nearest shape, if one is near; one of both hands only if they are together. */
export function shapeOf(
  s: Stand,
  side: Side,
  together = false,
): Shape | undefined {
  let best: Shape | undefined;
  let within = shaped;
  for (const one of known) {
    if (one.both && !together) continue;
    let sum = 0;
    let n = 0;
    for (const [joint, q] of Object.entries(one.each[side])) {
      const is = s.turns[side][joint];
      if (!is) continue;
      sum += (size(unspin(mul(back(q), is))) / degree) ** 2;
      n++;
    }
    const off = n ? Math.sqrt(sum / n) : Infinity;
    // The same shape has two names: that of both hands is for both.
    if (off > within || (off === within && !one.both)) continue;
    within = off;
    best = one;
  }
  return best;
}
