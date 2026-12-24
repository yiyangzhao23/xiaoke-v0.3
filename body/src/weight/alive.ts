// Her body from one frame to the next, as the page and the checks have it: how she
// means to be (motion), what her weight makes of it (flesh.ts), and back again, so
// that what she means next goes on from where she really is.
//
// How much she is helped is in help.ts, what is drawn if it goes wrong in
// unweighed.ts.
import { size, sub } from "../maths/index.ts";
import type { Figure } from "../figure/index.ts";
import type { Frame, Motion } from "../motion/index.ts";
import { createFlesh, type Flesh } from "./flesh.ts";
import type { Line } from "./forces/index.ts";
import { createHelp, strong } from "./help.ts";
import { createUnweighed } from "./unweighed.ts";

const stays = 1.6; // seconds she lies there when she has fallen

export type Alive = {
  frame(t: number): Frame; // how she is at t, in seconds; t only goes on
  // How long the last frame took, in milliseconds: what she means, and what her
  // weight makes of it.
  readonly spent: { means: number; weighs: number };
  flesh(): Flesh; // for checks
};
type Mind = Pick<
  Motion,
  "frame" | "helped" | "is" | "caught" | "fell" | "play"
>;
type Options = {
  readonly line?: Line; // the line at her waist; other than ours only in tests
  readonly says?: (what: string) => void; // is told when something goes wrong
  readonly clock?: () => number; // milliseconds; only for spent
};

// A body with weight for what a motion means.
export function createAlive(
  figure: Figure,
  motion: Mind,
  { line = strong, says, clock }: Options = {},
): Alive {
  let flesh = createFlesh(figure);
  const help = createHelp(line);
  const unweighed = createUnweighed(says);
  const spent = { means: 0, weighs: 0 };
  let last = -9;
  let shown: Frame | undefined;

  // ---- when she has fallen -------------------------------------------------
  let fell: number | undefined; // when she came to lie still
  function downs(t: number) {
    // The line holds her again as soon as she lies still.
    if (fell === undefined) help.slacken(1);
    motion.helped(Infinity); // what she meant waits where it was
    const lies = flesh.lying();
    if (!lies) return;
    motion.fell(lies);
    fell = t;
    help.returns();
  }
  // She gets up by herself, unless something else was asked of her meanwhile.
  function rises(aim: Frame, since: number) {
    const lies = aim.rests?.lies !== undefined;
    if (lies && since < stays) return;
    if (lies) motion.play({ body: "stand" });
    fell = undefined;
  }

  // ---- one frame -----------------------------------------------------------
  function sound(is: Frame, aim: Frame) {
    const all = [...is.hips, ...Object.values(is.bones).flat()];
    if (!all.every(Number.isFinite)) return false;
    // Who falls may come to lie further off.
    return size(sub(is.hips, aim.hips)) < (flesh.topples() ? 4 : 1.2);
  }
  // What motion has to know of how she really is.
  function tells() {
    motion.helped(flesh.reaches());
    const strays = flesh.strays();
    if (strays) motion.is(strays.at, strays.goes);
    const steps = flesh.steps();
    if (steps) motion.caught(steps);
  }
  function lives(aim: Frame, seconds: number, t: number): Frame {
    // Off her feet, or when they glide, nothing in what she means says how her
    // weight is carried.
    const more = aim.weight ? flesh.glides() : 1;
    Object.assign(flesh.line, help.after(seconds, more));
    const is = flesh.step(aim, seconds);
    // What went wrong does not get into what she means.
    if (seconds < 1e-4 || !sound(is, aim)) return is;
    if (flesh.topples()) downs(t);
    else {
      if (fell !== undefined) rises(aim, t - fell);
      tells();
    }
    return is;
  }
  function leavesOut(why: string) {
    unweighed.begins(why, shown);
    flesh = createFlesh(figure);
  }
  function shows(aim: Frame, seconds: number, t: number): Frame {
    if (!unweighed.on())
      try {
        const is = lives(aim, seconds, t);
        if (sound(is, aim)) return is;
        leavesOut("she was not where she could be");
      } catch (e) {
        leavesOut(String(e));
      }
    return unweighed.frame(aim, seconds);
  }
  function frame(t: number): Frame {
    const seconds = t - last;
    last = t;
    const from = clock?.() ?? 0;
    const aim = motion.frame(t);
    const then = clock?.() ?? 0;
    shown = shows(aim, seconds, t);
    spent.means = then - from;
    spent.weighs = (clock?.() ?? 0) - then;
    return shown;
  }

  return { frame, spent, flesh: () => flesh };
}
