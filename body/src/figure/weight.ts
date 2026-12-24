// What she weighs, part by part, from her own measures: how heavy each part of
// her is, where its middle lies, how hard it is to turn, and how strong the
// muscles are that turn it. Whatever has to do with her weight asks here.
import { add, size, sub, times, unit, type Vec } from "../maths/index.ts";
import type { Figure } from "./figure.ts";

/** One part of her as weight: what the mechanics in weight/ move. */
export type Part = {
  parent: number; // which part it hangs on; -1 for the first
  at: Vec; // its joint, with all parts at rest
  mass: number;
  middle: Vec; // from its joint to its middle of weight
  axis: Vec; // the way it is long
  along: number; // how hard it is to spin about that way, kg m2
  across: number; // and about any way across
};

// Of every part: its share of her weight in percent, its thickness as a share of
// her height, where its middle lies on the way to its end, and how strong the
// muscles are that turn it, in newton metres for each kilogram of her.
const kinds: Record<string, readonly [number, number, number, number]> = {
  hips: [12.5, 0.075, 0.5, 0],
  spine: [7.3, 0.065, 0.5, 2.6],
  chest: [10.4, 0.065, 0.5, 2.6],
  upperChest: [10.4, 0.065, 0.5, 2.6],
  neck: [1.2, 0.03, 0.5, 0.6],
  head: [5.5, 0.05, 0.5, 0.5],
  Shoulder: [1, 0.025, 0.5, 1.2],
  UpperArm: [2.55, 0.024, 0.57, 0.9],
  LowerArm: [1.38, 0.02, 0.46, 0.7],
  Hand: [0.56, 0.016, 0.5, 0.18],
  UpperLeg: [14.78, 0.042, 0.36, 4],
  LowerLeg: [4.81, 0.027, 0.44, 2.6],
  Foot: [1.29, 0.02, 0.5, 2.2],
};
// What hangs on what. A part comes after the one it hangs on.
const hangs: Record<string, string> = {
  hips: "",
  spine: "hips",
  chest: "spine",
  upperChest: "chest",
  neck: "upperChest",
  head: "neck",
};
for (const s of ["left", "right"])
  Object.assign(hangs, {
    [s + "Shoulder"]: "upperChest",
    [s + "UpperArm"]: s + "Shoulder",
    [s + "LowerArm"]: s + "UpperArm",
    [s + "Hand"]: s + "LowerArm",
    [s + "UpperLeg"]: "hips",
    [s + "LowerLeg"]: s + "UpperLeg",
    [s + "Foot"]: s + "LowerLeg",
  });

/** All of her as weight. What is said of every part stands in the order of names. */
export type Weight = {
  names: string[];
  number: Map<string, number>; // which part has that name
  parts: Part[];
  tall: number;
  weight: number; // kilograms
  long: number; // a leg
  strength: number[]; // of the muscles that turn a part, newton metres
};

// What she weighs, from her measures.
export function weigh(figure: Figure): Weight {
  const J = figure.joint;
  const names = Object.keys(hangs);
  const number = new Map(names.map((name, i) => [name, i]));
  const tall = figure.eyes[1] + 0.75 * (figure.eyes[1] - J.neck[1]);
  const weight = 18 * tall ** 2;
  const long = size(sub(J.leftFoot, J.leftUpperLeg)); // a leg
  const kind = (name: string) => kinds[name.replace(/^(left|right)/, "")];
  function endOf(name: string): [Vec, Vec] {
    const s = name.startsWith("left") ? "left" : "right";
    const j = J[name];
    const next: Record<string, string> = {
      spine: "chest",
      chest: "upperChest",
      upperChest: "neck",
      neck: "head",
      [s + "Shoulder"]: s + "UpperArm",
      [s + "UpperArm"]: s + "LowerArm",
      [s + "LowerArm"]: s + "Hand",
      [s + "UpperLeg"]: s + "LowerLeg",
      [s + "LowerLeg"]: s + "Foot",
    };
    if (name in next) return [j, J[next[name]]];
    if (name === "hips") {
      const [l, r] = [J.leftUpperLeg, J.rightUpperLeg];
      return [times(add(l, r), 0.5), J.spine];
    }
    if (name === "head") return [j, [0, tall, j[2] + 0.01 * tall]];
    if (name.endsWith("Hand"))
      return [j, add(j, [Math.sign(j[0]) * figure.reach, 0, 0])];
    const low = -0.65 * j[1];
    return [add(j, [0, low, -0.07 * long]), add(j, [0, low, 0.2 * long])];
  }
  const parts = names.map((name): Part => {
    const [share, thick, middle] = kind(name);
    const [a, b] = endOf(name);
    const mass = (share / 100) * weight;
    const r = thick * tall;
    const l = size(sub(b, a));
    return {
      parent: number.get(hangs[name]) ?? -1,
      at: J[name],
      mass,
      middle: sub(add(a, times(sub(b, a), middle)), J[name]),
      axis: unit(sub(b, a)),
      along: (mass * r * r) / 2,
      across: mass * ((l * l) / 12 + (r * r) / 4),
    };
  });
  return {
    ...{ names, number, parts, tall, weight, long },
    strength: names.map((name) => kind(name)[3] * weight),
  };
}
