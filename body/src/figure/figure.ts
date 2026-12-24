// The measures of a character: the numbers everything about her body starts from.
// They are taken once from the model (three-vrm) and do not change.
import type { Vec } from "../maths/index.ts";

// What is measured on the character once, in the T pose.
export type Figure = {
  joint: Record<string, Vec>;
  eyes: Vec; // between her eyes
  mouth: Vec; // the front of her lips
  chin: Vec;
  crown: number; // the top of the highest thing on her head
  reach: number; // wrist to the tip of the middle finger
  // How thick she is at a few heights, clothes and all.
  bands: { y: number; front: number; back: number; side: number }[];
};
