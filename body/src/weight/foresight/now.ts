// How she really stands when she begins to foresee a frame, and a load on her parts:
// what the files of this folder hand each other.
import { add, cross, sub, type Vec } from "../../maths/index.ts";
import type { Body } from "../body/index.ts";

export type Now = {
  readonly is: { readonly at: Vec; readonly goes: Vec }; // the middle of all of her
  // Of every part:
  readonly at: readonly Vec[]; // its joint,
  readonly middle: readonly Vec[]; // its middle of weight, from its joint,
  readonly arms: readonly Vec[]; // and from the middle of all of her
};
export function nowOf({ names, tree }: Body): Now {
  const is = tree.whole();
  const at = names.map((_, i) => tree.placeOf(i));
  const middle = names.map((_, i) => tree.midOf(i));
  const arms = names.map((_, i) => sub(add(at[i], middle[i]), is.at));
  return { is, at, middle, arms };
}

/** What every part has to be given at its joint, newtons and newton metres. */
export type Load = { readonly force: Vec[]; readonly moment: Vec[] };

// Something else gives a part so much force, at a place that far from its joint.
export function relieve(
  { force, moment }: Load,
  part: number,
  arm: Vec,
  by: Vec,
): void {
  force[part] = sub(force[part], by);
  moment[part] = sub(moment[part], cross(arm, by));
}
