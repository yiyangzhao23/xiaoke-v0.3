// Her lids: how she blinks by herself, and how far her eyes are closed because she
// was asked to, by the look, the face or a wink.
import { clamp, ease } from "../maths/index.ts";
import type { Side } from "../score/index.ts";
import { Follow, type Life } from "../timing/index.ts";
import type { Lids } from "./types.ts";

export type HerLids = {
  // Closed so far with the look, or with the face, to be there in so many seconds.
  shut: (much: number, t: number, lasts: number) => void;
  lower: (much: number, t: number, lasts: number) => void;
  wink: (side: Side, from: number, until: number) => void;
  // Her eyes go far: she blinks with it, if she has not just done so.
  jumps: (t: number) => void;
  // How far each eye is closed on purpose.
  asked: (t: number) => Lids;
  // How far each eye is closed in a frame, while they look so far up.
  frame: (t: number, up: number) => Lids;
};

// Her lids, open to begin with.
export function createLids({ random }: Life): HerLids {
  let blinks = { next: 1.5, at: -9, twice: false };
  const lid = new Follow([0]);
  const shut = new Follow([0]); // her eyes, closed on purpose
  let wink = { side: "right" as Side, from: -9, until: -9 };

  const shutBy = (t: number) => Math.max(lid.at(t)[0], shut.at(t)[0]);
  const winks = (t: number, side: Side) =>
    wink.side === side && t < wink.until + 0.2
      ? ease((t - wink.from) / 0.1) * (1 - ease((t - wink.until) / 0.18))
      : 0;
  function blink(t: number) {
    if (t >= blinks.next) {
      const twice = !blinks.twice && random() < 0.14;
      blinks = {
        at: t,
        twice,
        next: t + (twice ? 0.28 : 1.1 + 5.2 * random() ** 1.4),
      };
    }
    const since = t - blinks.at;
    return since < 0.075
      ? ease(since / 0.075)
      : since < 0.105
        ? 1
        : 1 - ease((since - 0.105) / 0.17);
  }
  return {
    shut: (much, t, lasts) => shut.aim([much], t, lasts),
    lower: (much, t, lasts) => lid.aim([much], t, lasts),
    wink: (side, from, until) => void (wink = { side, from, until }),
    jumps(t) {
      if (t - blinks.at > 0.5) blinks.next = Math.min(blinks.next, t);
    },
    asked(t) {
      const by = (side: Side) => Math.max(shutBy(t), winks(t, side));
      return [by("left"), by("right")];
    },
    frame(t, up) {
      const blinking = blink(t);
      // The lids go down with the eyes.
      const held = shutBy(t);
      const lower = clamp(-up / 90, 0, 0.22);
      const base0 = Math.max(held, held + lower * (1 - held));
      const each = (side: Side) => {
        const own = winks(t, side);
        const shut = Math.max(blinking * (own > 0.3 ? 0 : 1), own);
        return clamp(base0 + (1 - base0) * shut, 0, 1);
      };
      return [each("left"), each("right")];
    },
  };
}
