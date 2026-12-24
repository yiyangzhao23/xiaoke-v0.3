// How she holds herself, as the rest of the program has it: the numbers of a stance,
// and all that her posture can be asked.
import type { Eyes, Feel, Pose } from "../score/index.ts";
import type { Cue } from "../timing/index.ts";

// What her body adds so that a hand gets where it should: lean, side, turn,
// rise and lift, as in a line, and bow: all of her above her legs, forward.
export const helps = ["lean", "side", "turn", "rise", "lift", "bow"] as const;
export type Help = Partial<Record<(typeof helps)[number], number>>;

// Her trunk and hips, from a few numbers: degrees, metres, and hips, rise and
// lift as in a line.
export type Stance = Record<
  | "lean"
  | "side"
  | "turn"
  | "out"
  | "hips"
  | "bias"
  | "high"
  | "rise"
  | "lift"
  | "bow",
  number
>;

// Times are in seconds. A list of help has the numbers in the order of helps.
export type Posture = {
  // What she is to do from now on, if it is something else than before. Lifted is
  // which hand is up: a tilt goes to that side.
  take: (
    t: number,
    body: Cue<Pose> | undefined,
    head: Cue<Pose> | undefined,
    lifted: number,
  ) => void;
  // One frame of her, from her hips to her head, so much higher for a jump. Raise
  // is how far her shoulders are raised, in metres.
  frame: (
    t: number,
    dt: number,
    height: number,
    eyes: Cue<Eyes> | undefined,
  ) => { raise: number };
  // Her hips and all that carries them, from what grows on them: in a frame, or
  // without one as she will be when all has come to rest.
  stance: (to: Stance, frame?: { t: number; dt: number }) => void;
  // Her body as it is when nothing is asked of it.
  rest: () => void;
  // The pose that was asked for, if any.
  asked: () => Pose | undefined;
  // Where she will be when all has come to rest, by part.
  settled: (t: number) => (name: string) => number;
  // Whether she is still on her way to that, with so much help.
  moves: (t: number, all: number[]) => boolean;
  // What she adds so that a hand gets where it should.
  help: (all: number[], t: number, travel: number) => void;
  // How she goes along with her hands: side, turn and lean.
  follow: (t: number, to: number[], f: Feel) => void;
  // A push with the knees.
  push: (by: number) => void;
  // What is free takes up a new mood in the next frame.
  refresh: () => void;
};
