// How large she is and which height is in the middle, for one window and what counts
// of her: only sums, nothing is remembered here. When the picture moves is said in
// framing.ts.
import { mix } from "../maths/index.ts";
import type { Framed, Window } from "./types.ts";

// The highest of her that counts, the lowest, the widest, and her words.
export type Counts = { top: number; low: number; side: number; words: number };
// Pixels that are free, and pixels for a metre when she is seen whole, and from
// the waist up.
export type Sizes = { free: number; whole: number; close: number };

// The two sizes between which she is seen in a window.
export function sizes(
  { wide, high, top, foot, tall, broad }: Window,
  words: number,
): Sizes {
  const free = Math.max(80, high - top - foot);
  const whole = Math.min(free / tall, (0.94 * wide) / broad);
  const close = Math.max(
    1.25 * whole,
    Math.min(Math.max(80, free - words) / (0.47 * tall), wide / (0.42 * tall)),
  );
  return { free, whole, close };
}
// Pixels for a metre, so near.
export const sizeAt = (near: number, whole: number, close: number): number =>
  1 / mix(1 / whole, 1 / close, near);
// At a distance that the player holds, her words change nothing.
const heldAt = (w: Window, near: number) => {
  const { whole, close } = sizes(w, 0);
  return sizeAt(near, whole, close);
};
// The picture that fits. How near is 0 to see her whole, 1 from the waist up. Held
// is how far it is the player who says how large she is, and not what she does.
export function fit(w: Window, near: number, her: Counts, held = 0): Framed {
  const { free, whole, close } = sizes(w, her.words);
  const words = Math.min(her.words, 0.6 * free);
  // For her hands she is not made smaller than seen whole.
  const all = Math.min(whole, free / her.top);
  const fits = Math.max(
    0.45 * whole,
    Math.min(
      sizeAt(near, all, close),
      Math.max(all, (free - words) / Math.max(0.1, her.top - her.low)),
      w.wide / 2 / Math.max(0.1, her.side),
    ),
  );
  const scale = held
    ? Math.exp(mix(Math.log(fits), Math.log(heldAt(w, near)), held))
    : fits;
  // Her feet, from the lower edge.
  const feet = Math.min(w.foot + words, w.high - w.top - her.top * scale);
  return { scale, middle: (w.high / 2 - feet) / scale };
}
// How different two pictures are: 1 is just worth moving for.
export const differ = (a: Framed, b: Framed): number =>
  Math.max(
    Math.abs(a.scale / b.scale - 1) / 0.04,
    (Math.abs(a.middle - b.middle) * a.scale) / 14,
  );
// Whether something that counts is not in the free part of a picture.
export function lost(
  w: Window,
  { scale, middle }: Framed,
  her: Counts,
): boolean {
  const at = (y: number) => w.high / 2 + (y - middle) * scale;
  return (
    at(her.top) > w.high - w.top + 10 ||
    at(her.low) < w.foot + her.words - 6 ||
    her.side * scale > w.wide / 2 + 6
  );
}
