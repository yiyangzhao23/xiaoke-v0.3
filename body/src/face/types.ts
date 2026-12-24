// Her face as the rest of the program has it: all that it can be asked.
import type { Vec } from "../maths/index.ts";
import type { Eyes, Face } from "../score/index.ts";
import type { Cue } from "../timing/index.ts";

// How her eyes are turned in her head, in degrees, and how much further they go on
// purpose.
export type Gaze = {
  past: { turn: number; up: number };
  turn: number;
  up: number;
};
// Left and right: 1 is closed.
export type Lids = readonly [number, number];
// How strong each shape of her face is, 0 to 1; presets are for a character
// without the detailed shapes.
export type Mix = { shapes: Map<string, number>; presets: Map<string, number> };

// Times are in seconds.
export type HerFace = {
  // Where her eyes are to go: as a line says, or by themselves.
  look: (t: number, cue: Cue<Eyes> | undefined) => void;
  // Louder syllables move her head a little.
  speechBeats: (dt: number) => void;
  // How the eyes are turned in the head, when it is where it will be. The hand is
  // what she looks at if she is to look at her hand.
  gaze: (t: number, hand: Vec) => Gaze;
  // How far each eye is closed, while they look so far up.
  lids: (t: number, up: number) => Lids;
  // What her face shows. Lifted is which hand is up: a wink is on that side.
  face: (t: number, cue: Cue<Face> | undefined, lifted: number) => Mix;
  // How far the head goes with the eyes, turn and up, and nods in speech.
  along: (t: number) => number[];
  nods: () => number;
  // One nod, on a beat.
  nod: (much: number) => void;
  // What is free takes up a new mood in the next frame.
  refresh: () => void;
  // What she does with her eyes because she was asked to, without what they do
  // by themselves: how far each is closed, and whether they are to look somewhere.
  asked: (t: number) => { lids: Lids; gaze: boolean };
  // Whether she makes a sign with it, to be seen.
  signs: () => boolean;
};
