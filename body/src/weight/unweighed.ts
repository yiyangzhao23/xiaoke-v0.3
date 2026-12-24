// If something goes wrong with her weight, the page never breaks: she is drawn as she
// means to be, as if she had none, and goes over to that from how she was last seen.
import { mix, slerp, vec } from "../maths/index.ts";
import type { Frame } from "../motion/index.ts";

const lasts = 0.5; // seconds in which she goes over
const tries = 4; // so many times it may go wrong; then her weight stays out

export type Unweighed = {
  on(): boolean; // whether her weight is left out now
  begins(why: string, from: Frame | undefined): void; // from how she was last seen
  frame(aim: Frame, seconds: number): Frame; // the one to draw, while it is on
};

// Says is told of it the first time.
export function createUnweighed(says?: (what: string) => void): Unweighed {
  let drawn: { readonly from?: Frame; time: number } | undefined;
  let wrong = 0;
  return {
    on: () => !!drawn,
    begins(why, from) {
      if (!wrong++) says?.(`her weight is left out for a moment: ${why}`);
      drawn = { from, time: 0 };
    },
    frame(aim, seconds) {
      if (!drawn) return aim;
      const { from, time } = drawn;
      drawn.time += Math.min(seconds, 0.1);
      const u = Math.min(1, time / lasts);
      // She tries again, but not for ever.
      if (u === 1 && wrong < tries) drawn = undefined;
      if (!from || u === 1) return aim;
      return between(from, aim, u * u * (3 - 2 * u));
    },
  };
}

// Her bones and her hips between two frames; all else is as in the second.
function between(from: Frame, to: Frame, much: number): Frame {
  const bones = { ...to.bones };
  for (const [name, q] of Object.entries(from.bones))
    if (bones[name]) bones[name] = slerp(q, bones[name], much);
  const hips = vec((k) => mix(from.hips[k], to.hips[k], much));
  return { ...to, bones, hips };
}
