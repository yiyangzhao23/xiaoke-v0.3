// How a leg is bent between her hip and her foot when both ends are given: as near
// as can be to how she means it.
import { bendAt } from "../../figure/index.ts";
import {
  add,
  back,
  mul,
  size,
  sub,
  swing,
  unit,
  type Quat,
  type Vec,
} from "../../maths/index.ts";
import type { Aim, Body } from "../body/index.ts";

/** The numbers of its three parts, from the hip down. */
export type Joints = {
  readonly upper: number;
  readonly lower: number;
  readonly foot: number;
};
/** How the three are to be, from the hip down. Empty before anything is known. */
export type Way = {
  readonly own: readonly Quat[]; // turned against the part it hangs on,
  readonly turn: readonly Quat[]; // and as seen from outside
  readonly at: readonly Vec[]; // where each begins
};
export const none: Way = { own: [], turn: [], at: [] };

/** The two ends of a leg: how her hips and her sole are turned, and where they are. */
export type Ends = {
  readonly hips: Quat;
  readonly hip: Vec;
  readonly end: Vec;
  readonly sole: Quat;
};

// The knee goes to the side where she means it.
export function between(
  parts: Body["parts"],
  { upper, lower, foot }: Joints,
  aim: Aim,
  { hips, hip, end, sole }: Ends,
): Way {
  const knee = bendAt(
    hip,
    end,
    add(hip, sub(aim.at[lower], aim.at[upper])),
    size(sub(parts[lower].at, parts[upper].at)),
    size(sub(parts[foot].at, parts[lower].at)),
  );
  const to = (a: Vec, b: Vec, c: Vec, d: Vec) =>
    swing(unit(sub(b, a)), unit(sub(d, c)));
  const above = mul(
    to(aim.at[upper], aim.at[lower], hip, knee),
    aim.turn[upper],
  );
  const below = mul(
    to(aim.at[lower], aim.at[foot], knee, end),
    aim.turn[lower],
  );
  return {
    turn: [above, below, sole],
    at: [hip, knee, end],
    own: [
      mul(back(hips), above),
      mul(back(above), below),
      mul(back(below), sole),
    ],
  };
}
