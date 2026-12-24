// The kinds of words in body/data, as types: which fields a word for each part of her
// has. They are read and checked in data.ts.
import type { Vec } from "../../maths/index.ts";
import type { Eyes, Go, Look, Place, Touch } from "../../score/index.ts";

// What every word may have: its Chinese name, which is told of a movement up to the
// first "，"; other names for it; what is said of it on her page (say); and whether
// she seldom needs it (rare).
export type Named = {
  zh?: string;
  also?: string[];
  rare?: boolean;
  say?: string;
};
export type Word = Named & { zh: string };

// How far a part of a movement goes, or that and how late it is in the cycle.
export type Far = number | [number, number];

// Which way a palm or fingertips look, as words: "in+up".
export type FingersWord = Word & {
  digits: string; // thumb to little finger, 0 bent to 9 straight
  fan?: number;
  pinch?: number;
  hook?: number;
  opposed?: number;
  sign?: boolean;
  touch?: Touch;
  palm?: string;
  tips?: string;
  at?: "hand"; // both hands make it together
};
export type PlaceWord = Word & {
  on: Place["on"];
  bone?: string; // without its side, if it is on a bone
  at: Vec;
  palm?: string;
  tips?: string;
  elbow?: Vec;
  touch?: Touch;
  part?: Touch;
  sign?: Vec;
  loose?: boolean;
};
export type FacingWord = Word & {
  to: Vec;
  hers?: boolean; // her own left and right, the same for both hands
};
type Rhythm = { rate?: number; times?: number; pulse?: boolean };
export type MoveWord = Word &
  Rhythm & {
    ripple?: number;
    at?: "hand"; // the hands do it to each other
    side?: Far;
    wrist?: Far;
    bend?: Far;
    twist?: Far;
    curl?: Far;
    x?: Far;
    y?: Far;
    z?: Far;
    in?: Far;
  };
// Her head or her body: how it is held, how it moves, or where she goes.
export type PoseWord = Word & {
  turn?: number;
  up?: number;
  tilt?: number;
  poke?: number;
  lean?: number;
  side?: number;
  chest?: number;
  hips?: number;
  shoulders?: number;
  rise?: number;
  apart?: number;
  lift?: number;
  headUp?: number;
  on?: string; // what of her is on the floor
  move?: Record<string, number | boolean>;
  go?: GoWord;
};
export type GoWord = Partial<
  Pick<Go, "turn" | "side" | "near" | "jump" | "to" | "face">
>;
export type EyesWord = Word & {
  to?: NonNullable<Eyes["to"]>;
  turn?: number;
  up?: number;
  lids?: number;
  sign?: boolean;
};
export type FaceWord = Word & {
  shapes?: Record<string, number>;
  preset?: [string, number] | null; // for a face without these shapes
  lids?: number;
  wink?: boolean;
  sign?: boolean;
};
export type FeetWord = Word & {
  put?: number[]; // out to its own side, up, ahead
  carries?: boolean;
  air?: boolean;
};
export type FeelWord = Word & {
  speed?: number;
  size?: number;
  soft?: number;
  life?: number;
};
export type ViewWord = Word & Look;
// A whole line by a name: its other fields are as in any line she writes.
export type LineWord = Named & Record<string, unknown>;

// As far as each part of her goes: lowest and highest.
export type Limited = "body" | "head" | "hand" | "go";
export type Ranges = Record<string, [number, number]>;
