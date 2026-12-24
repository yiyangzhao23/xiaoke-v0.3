// How she falls: how every joint is bent, how far it goes from there at most, and how
// much of its muscle is left. She bends her arms before her and takes her chin in.
import { about, degree, swing, unit, type Quat } from "../../maths/index.ts";

export type Curl = {
  readonly turn: Quat;
  readonly most: number; // radians
  readonly tone: number; // 0 to 1
};

// Of the joint of a part. x is to her left, z to her front.
export function curl(name: string): Curl {
  const s = name.startsWith("right") ? -1 : 1;
  const nods = (x: number) => about([1, 0, 0], x * degree);
  // The bend, how far from there in degrees, and the tone.
  const ways: Record<string, [Quat, number, number]> = {
    spine: [nods(8), 25, 0.3],
    chest: [nods(8), 20, 0.3],
    upperChest: [nods(8), 20, 0.3],
    neck: [nods(20), 30, 0.7],
    head: [nods(15), 25, 0.7],
    Shoulder: [nods(0), 15, 0.4],
    UpperArm: [swing([s, 0, 0], unit([0.4 * s, -0.6, 0.7])), 75, 0.35],
    LowerArm: [about([0, 1, 0], -70 * s * degree), 65, 0.35],
    Hand: [nods(0), 45, 0.4],
    UpperLeg: [nods(-35), 55, 0.1],
    LowerLeg: [nods(55), 55, 0.15],
    Foot: [nods(15), 35, 0.3],
  };
  const [turn, most, tone] = ways[name.replace(/^(left|right)/, "")] ?? [
    nods(0),
    180,
    1,
  ];
  return { turn, most: most * degree, tone };
}
