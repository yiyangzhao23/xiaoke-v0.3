// Every thing she has on her is a place for a hand. The map of the figure says
// where it is; here is how a line may call it.
import { add, degree, size, sub, times, type Vec } from "../maths/index.ts";
import type { Place, Side } from "../score/index.ts";
import type { FigureMap } from "./map.ts";
import { thingCalled } from "./names.ts";
import type { Side as Where } from "./single.ts";

/** A thing with its place in the T pose. */
export type Worn = {
  name: string;
  side: Where; // her own
  bone: string;
  at: Place["at"]; // from the bone, x to her left, metres in the T pose
  size: number;
  // Where each of her hands gets to it, in front if that is to be had.
  touch?: Record<Side, Place["at"]>;
};

/** All that she wears. Her own limbs have words in the language itself. */
export const thingsOf = (map: FigureMap, joint: Record<string, Vec>): Worn[] =>
  map.things
    .filter((t) => !t.part)
    .flatMap((t) =>
      t.each
        .filter(({ on }) => joint[on])
        .map(({ on, at: [x, y, z], size, half }) => {
          const at: Vec = [t.side === "right" ? -x : x, y, z];
          const thing = { name: t.thing, side: t.side, bone: on, size, at };
          // On an arm it is wherever the arm is.
          if (/Arm|Hand|Shoulder/.test(on)) return thing;
          const by = (side: Side) =>
            sub(nearest(joint, side, add(joint[on], at), half, on), joint[on]);
          return { ...thing, touch: { left: by("left"), right: by("right") } };
        }),
    );

// Of all points on the outside of a thing the one that a hand gets to most
// easily, and that the player sees. What hangs behind her is touched behind.
function nearest(
  joint: Record<string, Vec>,
  side: Side,
  middle: Vec,
  half: Vec,
  on: string,
) {
  const s = side === "left" ? 1 : -1;
  const shoulder = joint[side + "UpperArm"];
  const arm = size(sub(joint[side + "Hand"], shoulder));
  const behind = middle[2] + half[2] < shoulder[2];
  const easy = add(
    shoulder,
    times([0.1 * s, -0.35, behind ? -0.5 : 0.75], arm),
  );
  let best = middle;
  let least = Infinity;
  for (let up = -75; up <= 75; up += 15)
    for (let round = 0; round < 360; round += 15) {
      const [a, b] = [up * degree, round * degree];
      const out: Vec = [
        Math.cos(a) * Math.sin(b),
        Math.sin(a),
        Math.cos(a) * Math.cos(b),
      ];
      if (!behind && out[2] < 0.25) continue;
      // A hand at her hat does not go across her face.
      if (on === "head" && (out[0] * s < 0.6 || out[1] < 0.35)) continue;
      const at = add(middle, [
        out[0] * half[0],
        out[1] * half[1],
        out[2] * half[2],
      ]);
      const far = size(sub(at, easy));
      if (far < least) [best, least] = [at, far];
    }
  return best;
}

const regions: [RegExp, RegExp][] = [
  [/头[上部顶]|帽子?上|head/i, /head|neck/i],
  [/胸[上口前]|身上|chest/i, /chest|neck/i],
  [/腰[上间]|裙子?上|hips?|waist|skirt/i, /hips|spine|UpperLeg/],
  [/腿上|leg|thigh/i, /Leg/],
  [/脚上|foot|feet/i, /Foot|Toes|LowerLeg/],
  [/手[上腕]|hand|arm/i, /Hand|Arm/],
];

/**
 * "头上的蝴蝶", "left shoe": one of the things for that hand, the nearest in
 * meaning.
 */
export function findThing(
  text: string,
  things: Worn[],
  hand: Side,
): Worn | undefined {
  const said = text.toLowerCase();
  const side = /左|\bleft\b/.test(said)
    ? "left"
    : /右|\bright\b/.test(said)
      ? "right"
      : undefined;
  const region = regions.find(([word]) => word.test(said));
  const core = said
    .replace(region?.[0] ?? /$^/, " ")
    .replace(/[左右]边?|\b(left|right|the|my|on)\b|的/g, " ")
    .replace(/[^\p{Script=Han}a-z]+/gu, "");
  if (!core) return undefined;
  const kind = thingCalled(text);
  const called = [
    (n: string) => n === core,
    (n: string) => core.includes(n),
    (n: string) => n.includes(core),
    (n: string) => !!kind && n.includes(kind),
    // 帽子 is any 帽, 裙子 any 裙.
    (n: string) => core.length > 1 && n.includes(core.replace(/[子儿]$/, "")),
  ]
    .map((fits) => things.filter((t) => fits(t.name.toLowerCase())))
    .find((all) => all.length);
  if (!called) return undefined;
  // What was said of it counts most, then that the hand gets there easily: on
  // an arm only the other hand does.
  const easy = (t: Worn) =>
    /Hand|Arm/.test(t.bone) ? t.side !== hand : t.side === hand;
  const worth = (t: Worn) =>
    (region?.[1].test(t.bone) ? 4 : 0) +
    (side === t.side ? 2 : 0) +
    (easy(t) ? 1 : 0);
  return called.reduce((best, t) => (worth(t) > worth(best) ? t : best));
}
