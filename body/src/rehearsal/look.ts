// How she stands at a moment of a rehearsal, read from her movements alone. The
// same from the bones of a model is three-vrm/read/stance.ts.
import { about, add, degree, mul, turned, type Vec } from "../maths/index.ts";
import type { At, Figure } from "../figure/index.ts";
import type { Frame, Motion } from "../motion/index.ts";
import type { Side } from "../score/index.ts";
import { handsAsked } from "./asked.ts";
import type { Faults } from "./faults.ts";
import type { Stand } from "./stance/index.ts";

/** A frame, where her bones are in it, and what is wrong in it. */
export type Moment = { frame: Frame; now: Record<string, At>; wrong: Faults };

/** Nobody looks yet, so all of her counts as seen. */
export function standAt(
  { frame, now }: Moment,
  { figure, motion, player }: { figure: Figure; motion: Motion; player: Vec },
): Stand {
  const palm = (side: Side) => {
    const { p, q } = now[side + "Hand"];
    const half = (side === "left" ? 0.5 : -0.5) * figure.reach;
    return { middle: add(p, turned(q, [half, 0, 0])), tip: 2 * half, p, q };
  };
  const [left, right] = [palm("left"), palm("right")];
  const tips = ({ p, q, tip }: typeof left): Vec[] => [
    add(p, turned(q, [0.8 * tip, 0, 0])),
  ];
  const turns = (side: Side) =>
    Object.fromEntries(
      Object.entries(frame.bones).filter(
        ([name]) =>
          name.startsWith(side) && /Thumb|Index|Middle|Ring|Little/.test(name),
      ),
    );
  const { q } = now.head;
  const eyes = motion.asked().eyes;
  const gaze = mul(
    about([0, 1, 0], frame.gaze.turn * degree),
    about([1, 0, 0], -frame.gaze.up * degree),
  );
  return {
    joint: Object.fromEntries(
      Object.entries(now).map(([name, { p }]) => [name, p]),
    ),
    rest: figure.joint,
    crown: figure.crown - figure.joint.head[1],
    palm: { left: left.middle, right: right.middle },
    fingers: { left: tips(left), right: tips(right) },
    turns: { left: turns("left"), right: turns("right") },
    head: { front: turned(q, [0, 0, 1]), up: turned(q, [0, 1, 0]) },
    gaze: eyes.gaze ? turned(mul(q, gaze), [0, 0, 1]) : undefined,
    player,
    seen: () => [0, 0],
    ...handsAsked(motion, frame),
    holds: motion.holds(),
    lids: eyes.lids,
    face: frame.shapes,
    fine: true,
    talking: false,
    doing: "",
  };
}
