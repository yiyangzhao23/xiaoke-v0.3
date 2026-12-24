// How an arm bends: the turns of its two bones for an elbow that is somewhere, and
// how far a wrist lets the hand turn on the forearm.
import {
  about,
  across,
  carry,
  clamp,
  cross,
  mul,
  spin,
  sub,
  twistOf,
  unit,
  unspin,
  type Quat,
  type Vec,
} from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";

// The turns of upper arm and forearm that belong to an elbow.
export function armTurns(
  side: Side,
  shoulder: Vec,
  elbow: Vec,
  wrist: Vec,
): { u: Quat; f: Quat } {
  const s = side === "left" ? 1 : -1;
  const u = unit(sub(elbow, shoulder));
  const f = unit(sub(wrist, elbow));
  const line = unit(sub(wrist, shoulder));
  const bulge = across(sub(elbow, shoulder), line);
  const hinge = unit(cross(bulge, line), [0, -s, 0]);
  const T: Vec = [s, 0, 0];
  const hinge0: Vec = [0, -s, 0];
  return { u: carry(T, hinge0, u, hinge), f: carry(T, hinge0, f, hinge) };
}
// How the hand sits on the forearm: roll, and bend at the wrist.
export function wristOf(
  side: Side,
  bend: Quat,
): { roll: number; flex: number; thumb: number } {
  const s = side === "left" ? 1 : -1;
  const T: Vec = [s, 0, 0];
  const roll = twistOf(bend, T);
  // The forearm rolls first, and the wrist bends on it.
  const w = unspin(mul(about(T, -roll), bend));
  // Towards the palm, and towards the thumb.
  return { roll, flex: -s * w[2], thumb: -s * w[1] };
}

export const sideways = 0.38; // how far a wrist bends to the side, in radians
// A wrist does not go further than a wrist goes.
export function limited(side: Side, bend: Quat): Quat {
  const s = side === "left" ? 1 : -1;
  const { roll, flex, thumb } = wristOf(side, bend);
  const f = clamp(flex, -1.2, 1.3);
  const d = clamp(thumb, -sideways, sideways);
  if (f === flex && d === thumb) return bend;
  return mul(about([s, 0, 0], roll), spin([0, -s * d, -s * f]));
}
// A hand that hangs: palm to her side, turned in a little.
export const hanging = (side: Side): Quat => {
  const s = side === "left" ? 1 : -1;
  return mul(about([s, 0, 0], 0.35 * s), about([0, 0, 1], -s * 0.1));
};
