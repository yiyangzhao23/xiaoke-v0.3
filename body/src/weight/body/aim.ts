// How she means to be in a frame, as seen from outside: where every part is, how it
// is turned, and how fast both go. It comes from motion's frame alone; how she
// really is stands in the tree of body.ts.
import type { Frame } from "../../motion/index.ts";
import {
  add,
  back,
  dot,
  mul,
  sub,
  times,
  turned,
  unspin,
  zero,
  type Quat,
  type Vec,
} from "../../maths/index.ts";
import { type Body, heavy } from "./body.ts";

export type Aim = {
  readonly own: Float64Array; // every part's turn against the one it hangs on
  readonly turn: Quat[];
  readonly at: Vec[];
  readonly middle: Vec[];
  readonly moves: Vec[]; // how fast the middle goes, against the middle of all of her
  readonly spin: Vec[]; // how fast it turns
  readonly swing: Vec[]; // and how much that is about its middle
  readonly whole: Vec; // the middle of all of her,
  readonly goes: Vec; // how fast it goes,
  // and by its law how it speeds up, and how far it is from where that has it.
  // Without a law she is in the air, or on more than her feet.
  readonly law?: { readonly rush: Pair; readonly off: Pair };
};
type Pair = readonly [number, number]; // to her left and to her front

// What a frame means, so many seconds after the aim that was before it. Without one
// she does not move.
export function aimOf(
  { figure, names, parts, tree, mean }: Body,
  frame: Frame,
  seconds: number,
  was: Aim | undefined,
): Aim {
  const J = figure.joint;
  const { parent } = tree;
  const own = new Float64Array(4 * names.length);
  const [turn, at]: [Quat[], Vec[]] = [[], []];
  const [middle, spin, swing]: Vec[][] = [[], [], []];
  names.forEach((name, i) => {
    const q = frame.bones[name] ?? [0, 0, 0, 1];
    const p = parent[i];
    turn[i] = i ? mul(turn[p], q) : q;
    at[i] = i
      ? add(at[p], turned(turn[p], sub(J[name], parts[p].at)))
      : add(J.hips, frame.hips);
    middle[i] = add(at[i], turned(turn[i], parts[i].middle));
    for (let k = 0; k < 4; k++) own[4 * i + k] = q[k];
    spin[i] = was
      ? times(unspin(mul(turn[i], back(was.turn[i]))), 1 / seconds)
      : zero;
    const { axis, along, across } = parts[i];
    const u = turned(turn[i], axis);
    swing[i] = add(
      times(spin[i], across),
      times(u, (along - across) * dot(u, spin[i])),
    );
  });
  const whole = mean(middle);
  const { weight } = frame;
  const law = weight && lawOf(weight, whole);
  const rest = { own, turn, at, middle, spin, swing, whole, law };
  if (!was) return { ...rest, moves: at.map(() => zero), goes: zero };
  const off = times(sub(whole, was.whole), 1 / seconds);
  return {
    ...rest,
    goes: weight ? [weight.goes[0], off[1], weight.goes[1]] : off,
    moves: middle.map((p, i) =>
      times(sub(sub(p, whole), sub(was.middle[i], was.whole)), 1 / seconds),
    ),
  };
}

function lawOf(
  { at, from }: NonNullable<Frame["weight"]>,
  whole: Vec,
): Aim["law"] {
  const quick = heavy / Math.max(0.1, whole[1]);
  return {
    rush: [quick * (at[0] - from[0]), quick * (at[1] - from[1])],
    off: [whole[0] - at[0], whole[2] - at[1]],
  };
}

// The same aim, with every part at rest.
export const standsStill = (aim: Aim): Aim => ({
  ...aim,
  moves: aim.moves.map(() => zero),
  spin: aim.spin.map(() => zero),
  swing: aim.swing.map(() => zero),
});
