// What the folder gives to others, as types: the window she is seen in, the
// picture of her, and all that the view (view.ts) and the framing (framing.ts) can
// be asked.
import type { Vec } from "../maths/index.ts";
import type { Look } from "../score/index.ts";

// The window, in its own pixels.
export type Window = {
  wide: number;
  high: number;
  top: number; // covered at the top
  foot: number; // covered at the foot, always
  words: number; // and by her words, above that
  // Her size when she stands, in metres: her height, and her width with her
  // arms out.
  tall: number;
  broad: number;
};
// How she is now, in metres: from the top of her hat to her chin, how much higher
// and lower her hands are than that, and how far to the side she goes from the
// middle.
export type Extent = {
  head: readonly [number, number]; // above the ground
  above: number;
  below: number;
  side: number;
};
export type Framed = {
  scale: number; // pixels for a metre
  middle: number; // the height in the middle, metres
};
// How she is seen in a frame.
export type Picture = {
  scale: number; // pixels for a metre
  at: Vec; // the point in the middle
  // The side it is seen from: 0 is the first view, 90 from where x goes. And
  // how far from above, in degrees.
  yaw: number;
  pitch: number;
};
// What of her is to be in sight: where she stands, x and z, and points of her
// with their size, from the floor she stands on.
export type Seen = Omit<Extent, "side"> & {
  spot: readonly [number, number];
  points: { at: Vec; half: number }[];
  hands: Record<"left" | "right", Vec>;
};

// How large she is in the window. Near is 0 to see her whole, 1 from the waist up.
export type Framing = {
  // The window from now on; without one there is no picture.
  see: (to: Window | undefined) => void;
  // How far to each side of the middle is seen, in metres.
  side: (near: number) => number;
  // How near fingers are told apart.
  clear: () => number;
  // How near a held view is that shows her as she is seen now.
  near: () => number;
  // The lowest height that her words do not cover, in the last picture.
  lowest: (t: number) => number;
  // The picture at a time. Held is how far it is the player who says how large
  // she is, 0 to 1.
  frame: (
    t: number,
    near: number,
    extent: Extent,
    held: number,
  ) => Framed | undefined;
};

// The player's eyes. Times are in seconds, angles in degrees.
export type View = {
  // The side from which she is looked at, for "to you" and "away".
  yaw: () => number;
  // How far from above she is seen at the moment.
  pitch: () => number;
  // Where the viewer is.
  viewer: () => Vec;
  // Says where the viewer is, and through which window.
  watch: (from: Vec, window?: Window) => void;
  // How near the view is, or is on its way to.
  near: () => number;
  // That near from now on, to be there in so many seconds.
  aim: (to: number, t: number, lasts: number) => void;
  // How near by itself from now on. At once is before anybody sees her.
  stand: (t: number, close: number, atOnce: boolean) => void;
  // The player comes nearer by that much.
  approach: (t: number, by: number) => void;
  // The player goes round her and up.
  turn: (round: number, up: number) => void;
  // As it was before the player touched it.
  reset: (t: number) => void;
  // The same, said in words, while she faces that way.
  look: (t: number, to: Look, face: number) => void;
  // The picture at a time. Small is whether she shows something that is only
  // made out from near.
  frame: (t: number, her: Seen, small: boolean) => Picture | undefined;
};
