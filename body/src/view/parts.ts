// A part of her that is looked at by name, "face" or "feet": how much is seen of it,
// where it is, and how the view goes over to it and back to all of her.
import { between, mix, type Vec } from "../maths/index.ts";
import type { Shows } from "../score/index.ts";
import { Follow } from "../timing/index.ts";
import type { Seen, Window } from "./types.ts";

// How much of her height is seen of a part, in metres, and from how far above
// at least: what is low is not looked at from the floor.
const parts: Record<Shows, { high: number; up: number }> = {
  face: { high: 0.62, up: 0 },
  hands: { high: 0.85, up: 0 },
  left: { high: 0.55, up: 0 },
  right: { high: 0.55, up: 0 },
  feet: { high: 0.75, up: 28 },
};
// Where a part of her is.
function placeOf(part: Shows, { spot, head, hands }: Seen): Vec {
  const [x, z] = spot;
  if (part === "face") return [x, (head[0] + 2 * head[1]) / 3, z];
  if (part === "feet") return [x, 0.08, z];
  if (part === "hands") return between(hands.left, hands.right, 0.5);
  return hands[part];
}

// Pixels for a metre, and the point in the middle.
export type Shot = { scale: number; at: Vec };
export type Closer = {
  // From now on at that part, or at all of her.
  look: (t: number, at: Shows | undefined) => void;
  // From how far above at least, degrees.
  up: () => number;
  // Goes on to that time, in every frame, also when there is no picture.
  goes: (t: number) => void;
  // What is seen instead of a picture of all of her.
  frame: (dt: number, now: number, her: Seen, w: Window, all: Shot) => Shot;
};

// The look at a part of her, for one view: at first at none.
export function createCloser(): Closer {
  let part: Shows | undefined;
  let faces = 0; // how far it is the part that is seen, 0 to 1
  const looks = new Follow([0]);
  let there: Vec | undefined; // where it is, which the view follows calmly
  return {
    look(t, at) {
      if (at === part) return;
      part = at;
      looks.aim([at ? 1 : 0], t, 0.9);
    },
    up: () => (part ? parts[part].up : 0),
    goes: (t) => void (faces = looks.at(t)[0]),
    frame(dt, now, her, { high, top, foot, words }, all) {
      const to = part && placeOf(part, her);
      if (to) {
        const go = 1 - Math.exp(-3 * dt);
        there = there && faces > 0.01 ? between(there, to, go) : to;
      }
      if (!there || faces < 1e-3) return all;
      const free = Math.max(80, high - top - foot - words);
      const scale = (free / parts[part ?? "face"].high) * 2 ** (1.5 * now);
      // In the middle of what is free above her words.
      const middle = there[1] - (foot + words - top) / 2 / scale;
      return {
        scale: Math.exp(mix(Math.log(all.scale), Math.log(scale), faces)),
        at: between(all.at, [there[0], middle, there[2]], faces),
      };
    },
  };
}
