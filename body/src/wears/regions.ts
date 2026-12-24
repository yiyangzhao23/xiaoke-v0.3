// The parts of her that things are found on, from the names of human bones.
export type Region =
  | "head"
  | "neck"
  | "chest"
  | "hips"
  | "arm"
  | "hand"
  | "leg"
  | "foot";

/** The part of her that this bone belongs to. */
export function regionOf(bone: string): Region {
  if (/head|jaw|eye/i.test(bone)) return "head";
  if (/neck/i.test(bone)) return "neck";
  if (/chest|shoulder/i.test(bone)) return "chest";
  if (/hips|spine/i.test(bone)) return "hips";
  if (/arm$/i.test(bone)) return "arm";
  if (/leg$/i.test(bone)) return "leg";
  if (/foot|toes/i.test(bone)) return "foot";
  return "hand";
}

/** The same for what is worn: over the upper leg it belongs to the skirt. */
export const wornOn = (bone: string): Region =>
  /UpperLeg$/.test(bone) ? "hips" : regionOf(bone);
