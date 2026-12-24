// The things she draws with, and how her hands have them: to draw on the board, to
// show it, and to get something out from behind her back.
import { carry, degree, unit, type Quat, type Vec } from "../../maths/index.ts";
import type { Hand } from "../../score/index.ts";
import type { Shape } from "../../figure/index.ts";
import { belonging } from "../../items/index.ts";
import { placeOf, words } from "../../language/index.ts";

export const board = belonging("board");
export const marker = belonging("marker");
// What such a thing always has.
function given<T>(it: T | undefined): T {
  if (it === undefined) throw new Error("her board or her marker is not whole");
  return it;
}
export const page = given(board.page);
export const [wide, high] = board.size;
export const grip = given(board.hold)[0];
export const pen = given(marker.hold)[0]; // how the marker is held
export const nib = given(marker.tip); // and where it writes
export const half = Math.abs(grip.at[0]);
// How the marker stands on the page, in the page's axes: it leans to the right and
// to her, and she has it from below.
export const writing: Quat = carry(
  [0, 1, 0],
  [1, 0, 0],
  unit([0.35, -0.14, 0.93]),
  [0.88, 0.39, -0.28],
);

export type Poses = {
  shows: Hand; // turned to the viewer, in both hands
  aside: Hand; // the same in one hand, clear of the middle of her
  // To draw on it: its lower edge at her waist and its top away from her. At is
  // where that hand is, in shoulder widths, and tips the way its fingers point.
  props: Hand & { at: { at: Vec }; tips: Vec };
  writes: Hand;
  behind: Hand;
  // Where the other hand makes a sign: beside the board, with the fingers up to its
  // upper edge.
  beside: Vec;
};

// How a hand has the board by its side: the edge in the palm, its fingers over the
// front. In shoulder widths from the middle between her shoulders.
const hasIt = (at: Vec, back: number) =>
  ({
    at: { on: "chest", at, free: false, touch: "palm" },
    fingers: grip.fingers,
    palm: [-1, 0, 0],
    tips: [0, 0.16 - Math.sin(back * degree), Math.cos(back * degree)],
    elbow: [0.35, -1, -0.3],
  }) satisfies Hand;

// These poses for a body of her measures.
export function createPoses({ figure, W }: Pick<Shape, "figure" | "W">): Poses {
  const edge = half / W;
  const outer: Vec = [2 * edge + 0.38, -0.55, 0.95];
  return {
    shows: hasIt([edge, -0.98, 1.36], 0),
    aside: hasIt(outer, 0),
    // As far out as that, her hand has room between the page and her.
    props: hasIt([edge, -0.9, 1.5], 48),
    writes: {
      at: { on: "page", at: [0, 0, 0], free: false, touch: "tip" },
      fingers: pen.fingers,
      elbow: [0.8, -0.8, 0],
    },
    behind: { at: placeOf(given(words.at.get("back"))) },
    beside: [
      outer[0] - edge,
      outer[1] + (high - grip.at[1] - 0.58 * figure.reach) / W,
      outer[2],
    ],
  };
}
