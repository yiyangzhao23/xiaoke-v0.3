// @xiaoke/body: 小可's body language, without a renderer.
//
// The core reads a line that she writes, moves her by it frame by frame, and
// says what she has on her and how she stands. It has no DOM, network,
// provider or three.js imports. A renderer shows it: see ./three-vrm.

// The language: reading a line, the words it has, and words she has learnt.
export { book, learn, moods, read } from "./language/index.ts";
export type { Learnt } from "./language/index.ts";
export type { Rests } from "./score/index.ts";

// Her movements: a line goes in, and a whole pose comes out for every frame.
export { createMotion } from "./motion/index.ts";
export type { Frame, Motion, Report } from "./motion/index.ts";
export type { Figure } from "./figure/index.ts";

// Her weight: what becomes of a pose, how she keeps her balance, and how she falls.
export { createAlive } from "./weight/index.ts";
export type { Alive } from "./weight/index.ts";

// How she is seen: the picture of a frame, and where the eyes are for it.
export { eyesOf } from "./view/index.ts";
export type { Picture } from "./view/index.ts";

// What she wears, found from the pieces of her model.
export {
  colourName,
  describeFigure,
  findThing,
  isSkin,
  mapFigure,
  thingsOf,
} from "./wears/index.ts";
export type { FigureMap, Note, Piece, Pieces, Worn } from "./wears/index.ts";

// What she can have in her hands, and what she draws.
export { belonging, belongings, drawingOf, reached } from "./items/index.ts";
export type {
  Belonging,
  Drawing,
  Held,
  Shape as Drawn,
  Stroke,
} from "./items/index.ts";

// The room she is in: its things, loose ones too, the way to them, and its words.
export {
  createLooseThings,
  describeRoom,
  thingOf,
  wayTo,
  whereIn,
} from "./room/index.ts";
export type {
  Box,
  Goal,
  Grip,
  LooseThings,
  NoWay,
  Own,
  Part,
  Ray,
  Room,
  Thing,
  Way,
} from "./room/index.ts";

// Trying a line before she does it, and how she stands, in words.
export {
  describeStance,
  rehearse,
  rehearsed,
  steady,
} from "./rehearsal/index.ts";
export type { Beat, Rehearsal, Stand } from "./rehearsal/index.ts";
