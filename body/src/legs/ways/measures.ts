// What all ways to carry herself share: what is asked of her hips, and how high the
// parts of her are that lie on the floor.
import { sub, turned, type Quat, type Vec } from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";
import type { Shape } from "../../figure/index.ts";

// How much higher her hips are to be, how far out to a side, which foot is up, in
// the numbers of a line; how they are turned, and what grows on them.
export type Hips = {
  high: number; // metres
  rise: number;
  hips: number;
  lift: number;
  bias: number; // metres, from one foot to the other
  bow: number; // degrees, that her hips are tipped forward with all above them
  turn: Quat;
  trunk: (lean?: number, side?: number) => void; // so much more, degrees
};

// In metres; what lies on the floor is measured to its middle.
export type Measures = {
  long: number; // a leg
  kneeHigh: number;
  footHigh: number;
  seatHigh: number;
};
export function measure({ thigh, shin }: Shape): Measures {
  const long = thigh + shin;
  const [kneeHigh, footHigh] = [0.075 * long, 0.075 * long];
  return { long, kneeHigh, footHigh, seatHigh: 0.11 * long };
}
// Where a knee comes down, ahead of where that foot stood.
export const kneeAhead = ({ long }: Measures): number => 0.1 * long;
// Where a leg begins, from the middle of her hips as they are turned.
export const hangs = ({ J }: Shape, { turn }: Hips, side: Side): Vec =>
  turned(turn, sub(J[side + "UpperLeg"], J.hips));
