// Where every bone of hers is in a frame, from the turns alone, as a renderer has it.
import type { Frame } from "../motion/index.ts";
import { add, mul, sub, turned } from "../maths/index.ts";
import type { At, Figure } from "../figure/index.ts";

const parent: Record<string, string> = {
  spine: "hips",
  chest: "spine",
  upperChest: "chest",
  neck: "upperChest",
  head: "neck",
};
for (const s of ["left", "right"])
  Object.assign(parent, {
    [s + "Shoulder"]: "upperChest",
    [s + "UpperArm"]: s + "Shoulder",
    [s + "LowerArm"]: s + "UpperArm",
    [s + "Hand"]: s + "LowerArm",
    [s + "UpperLeg"]: "hips",
    [s + "LowerLeg"]: s + "UpperLeg",
    [s + "Foot"]: s + "LowerLeg",
  });

/** By the name of the bone: where it begins and how it is turned. */
export function bonesIn(
  { joint: J }: Figure,
  frame: Frame,
): Record<string, At> {
  const at: Record<string, At> = {
    hips: { p: add(J.hips, frame.hips), q: frame.bones.hips },
  };
  for (const [name, up] of Object.entries(parent))
    at[name] = {
      p: add(at[up].p, turned(at[up].q, sub(J[name], J[up]))),
      q: mul(at[up].q, frame.bones[name]),
    };
  return at;
}
