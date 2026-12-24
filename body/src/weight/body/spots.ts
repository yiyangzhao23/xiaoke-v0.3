// Where she can touch the floor: soles, knees, seat, hands, elbows, shoulders, head.
// What the floor does there is in forces/floor.ts.
import type { Figure, Weight } from "../../figure/index.ts";
import { sub, zero, type Vec } from "../../maths/index.ts";

/** A round spot on a part: where it is from the joint, and how thick. */
export type Spot = {
  readonly part: number;
  readonly at: Vec;
  readonly r: number;
};

// All of them, from her measures.
export function spotsOf(
  figure: Figure,
  { long, tall }: Weight,
  partOf: (name: string) => number,
): Spot[] {
  const J = figure.joint;
  const spots: Spot[] = [];
  const spot = (name: string, at: Vec, r: number) =>
    spots.push({ part: partOf(name), at, r });
  for (const s of ["left", "right"]) {
    const low = -J[s + "Foot"][1];
    for (const x of [-0.035, 0.035]) {
      spot(s + "Foot", [x * long, low, -0.06 * long], 0);
      spot(s + "Foot", [x * long, low, 0.13 * long], 0);
    }
    spot(s + "Foot", [0, low, 0.2 * long], 0);
    spot(s + "Foot", zero, 0.075 * long);
    spot(s + "LowerLeg", zero, 0.075 * long);
    const x = (s === "left" ? 0.08 : -0.08) * long;
    spot("hips", [x, -0.05 * long, -0.02 * long], 0.1 * long);
    spot(s + "Hand", [Math.sign(x) * 0.5 * figure.reach, 0, 0], 0.02);
    spot(s + "Hand", zero, 0.02);
    spot(s + "LowerArm", zero, 0.035);
    spot(s + "UpperArm", zero, 0.05);
  }
  spot("head", sub([0, figure.eyes[1], J.head[2]], J.head), 0.06 * tall);
  spot("chest", zero, 0.06 * tall);
  return spots;
}
