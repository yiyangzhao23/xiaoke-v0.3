// What is plainly wrong in a frame, whoever looks at it: a hand inside her, a
// foot that slides while it stands, a joint that turns faster than anybody's.
import type { Frame, Motion } from "../motion/index.ts";
import {
  about,
  add,
  back,
  between,
  clamp,
  degree,
  dot,
  mul,
  size,
  sub,
  turned,
  unspin,
  type Vec,
} from "../maths/index.ts";
import type { Side } from "../score/index.ts";
import type { At, Figure } from "../figure/index.ts";

export type Faults = {
  inside: { side: Side; on: string; deep: number }; // metres
  slide: { side: Side; far: number }; // metres from where the foot came down
  quick: { joint: string; turn: number }; // radians a second
};

function apart(p: Vec, a: Vec, b: Vec) {
  const ab = sub(b, a);
  const long = dot(ab, ab);
  const t = long ? clamp(dot(sub(p, a), ab) / long, 0, 1) : 0;
  return size(sub(p, between(a, b, t)));
}

/** Looks at one frame after the other; seconds is the time since the last one. */
export function createFaults(
  figure: Figure,
  motion: Motion,
): (frame: Frame, now: Record<string, At>, seconds: number) => Faults {
  const down: Partial<Record<Side, Vec>> = {}; // where a foot has stood since
  let before: Frame["bones"] | undefined;
  return (frame: Frame, now: Record<string, At>, seconds: number): Faults => {
    const found: Faults = {
      inside: { side: "left", on: "", deep: 0 },
      slide: { side: "left", far: 0 },
      quick: { joint: "", turn: 0 },
    };
    const { solid, inside, feet, ground, changing } = motion.inspect();
    // As she herself has it, wherever she stands.
    const home = about([0, 1, 0], -ground[2] * degree);
    const own = ([x, y, z]: Vec) =>
      turned(home, [x - ground[0], y, z - ground[1]]);
    for (const side of ["left", "right"] as const) {
      const hand = now[side + "Hand"];
      const half = 0.45 * figure.reach * (side === "left" ? 1 : -1);
      const palm = own(add(hand.p, turned(hand.q, [half, 0, 0])));
      const deep = (on: string, by: number) => {
        if (by > found.inside.deep) found.inside = { side, on, deep: by };
      };
      for (const { on, r, at } of solid) deep(on, r - apart(palm, ...at));
      deep("clothes", inside(palm));
      // The ball of the foot: the heel may come up.
      const { p, q } = now[side + "Foot"];
      const { [side + "UpperLeg"]: hip, [side + "Foot"]: ankle } = figure.joint;
      const ball: Vec = [0, -ankle[1], 0.13 * (hip[1] - ankle[1])];
      const foot = add(p, turned(q, ball));
      const { lift, lasts } = feet[side];
      if (lift || lasts || changing || foot[1] > 0.005) delete down[side];
      else {
        const far = size(sub(foot, (down[side] ??= foot)));
        if (far > found.slide.far) found.slide = { side, far };
      }
    }
    if (before && seconds > 0)
      for (const [joint, q] of Object.entries(frame.bones)) {
        const turn = size(unspin(mul(back(before[joint]), q))) / seconds;
        if (turn > found.quick.turn) found.quick = { joint, turn };
      }
    before = frame.bones;
    return found;
  };
}
