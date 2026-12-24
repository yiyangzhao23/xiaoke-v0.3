// The parts of a hand that can touch something, and where each of them is from its
// wrist, in the T pose: x along the fingers, the palm down.
import {
  add,
  between,
  mul,
  still,
  sub,
  times,
  turned,
  type Vec,
} from "../../maths/index.ts";
import type { Hand, Side, Touch } from "../../score/index.ts";
import type { Shape } from "../../figure/index.ts";
import { shapeTurns } from "./fingers.ts";

export type Parts = {
  // The part of a hand that is held like that; its palm if none is named.
  partOf: (side: Side, touch: Touch | undefined, hand: Hand) => Vec;
  // Where the end of a finger is.
  fingerEnd: (side: Side, finger: "Thumb" | "Index", hand: Hand) => Vec;
};

// The parts of her hands, by her measures.
export function createParts({ figure, J }: Shape): Parts {
  function partOf(side: Side, touch: Touch | undefined, hand: Hand): Vec {
    const s = side === "left" ? 1 : -1;
    const R = figure.reach;
    if (touch === "tip" && (hand.fingers?.opposed ?? 0) > 0.4)
      return between(
        fingerEnd(side, "Thumb", hand),
        fingerEnd(side, "Index", hand),
        0.5,
      );
    return touch === "tip"
      ? fingerEnd(side, "Index", hand)
      : touch === "fingers"
        ? [0.72 * R * s, -0.1 * R, 0]
        : touch === "knuckles"
          ? [0.4 * R * s, -0.1 * R, 0]
          : touch === "back"
            ? [0.42 * R * s, 0.12 * R, 0]
            : touch === "wrist"
              ? [-0.1 * R * s, 0, 0]
              : [0.42 * R * s, -0.09 * R, 0];
  }
  // Where the end of a finger is, from the wrist, for a hand held like that.
  function fingerEnd(side: Side, finger: "Thumb" | "Index", hand: Hand): Vec {
    const R = figure.reach;
    const s = side === "left" ? 1 : -1;
    const f = hand.fingers;
    const names = (
      finger === "Thumb"
        ? ["Metacarpal", "Proximal", "Distal"]
        : ["Proximal", "Intermediate", "Distal"]
    ).map((n) => side + finger + n);
    const guess: Vec = [0.93 * R * s, -0.03 * R, 0.12 * R];
    if (!f || !names.every((n) => J[n])) return guess;
    const turns = shapeTurns(side, f);
    let q = still;
    let p = sub(J[names[0]], J[side + "Hand"]);
    names.forEach((name, i) => {
      q = mul(q, turns[name]);
      const bone =
        i < 2
          ? sub(J[names[i + 1]], J[name])
          : times(sub(J[name], J[names[1]]), 0.95);
      p = add(p, turned(q, bone));
    });
    return p;
  }

  return { partOf, fingerEnd };
}
