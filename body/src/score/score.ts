// What a line of the body language means, in numbers: what each part of her is to
// do. What is not there, nobody has asked for.
import type { Vec } from "../maths/index.ts";

export type Side = "left" | "right";
export const sides = ["left", "right"] as const;
export const other = { left: "right", right: "left" } as const;
export type Feel = { speed: number; size: number; soft: number; life: number };
export type Fingers = {
  name?: string;
  // Thumb to little finger, 0 bent to 1 straight.
  straight: readonly [number, number, number, number, number];
  fan: number;
  pinch: number; // thumb and index finger meet
  hook: number; // bent at the outer joints, with a straight knuckle
  opposed: number; // the thumb stands opposite the fingers, as round a cup
  sign: boolean; // made to be seen, so its palm is shown
  meets?: boolean; // a shape that both hands make together
  touch?: Touch;
  palm?: Vec;
  tips?: Vec;
};
type Part = "head" | "crown" | "mouth" | "chin" | "chest" | "hips";
export type Touch = "tip" | "fingers" | "palm" | "knuckles" | "back" | "wrist";
export type Place = {
  // On the arm it is a direction from the shoulder, as long as the arm is
  // stretched. On the hand it is a part of the other hand.
  // On a bone it is from where that bone begins, x to her left.
  // On the floor it is from below that shoulder, out to its side and ahead.
  // On the page it is where the point of her pen belongs (see arms).
  on: Part | "arm" | "hand" | "bone" | "floor" | "page";
  bone?: string;
  metres?: boolean; // rather than shoulder widths
  at: Vec; // x to that hand's own side
  off?: Vec; // how far from there, in shoulder widths
  part?: Touch; // of the other hand
  by?: Place; // where the hands meet, x to her left
  loose?: boolean; // the arm only hangs there
  palm?: Vec;
  tips?: Vec;
  elbow?: Vec;
  touch?: Touch;
  sign?: Vec; // where a sign stands that is held up here
  free: boolean; // in the open air, so its size may be changed
};
// A movement: how far each part of it goes, and how late it is in the cycle.
export type Move = {
  rate: number;
  times: number;
  pulse: boolean; // there and back to one side, rather than to both
  ripple: number;
  parts: Record<string, readonly [number, number]>;
  meets?: boolean; // the hands do it to each other
};
export type Hand = {
  fingers?: Fingers;
  at?: Place;
  palm?: Vec;
  tips?: Vec;
  elbow?: Vec;
  touch?: Touch; // which part of the hand is at the place
  move?: Move;
  holds?: string; // the thing she is to have in it, "" for none
};
// What of her rests on the floor: each leg by its foot or its knee, her seat, and
// which side of her trunk when she lies; and a hand that is put there.
export type Lies = "back" | "front" | Side;
export type Rests = Record<Side, "foot" | "knee"> & {
  seat: boolean;
  lies?: Lies;
  hands?: Side[];
};
export type Pose = {
  set: Record<string, number>;
  moves: Move[];
  rests?: Rests; // as it is when nobody says so
};
// Where she stands: what changes, from where she is.
export type Go = {
  turn: number; // degrees, to her left
  side: number; // steps, to her left
  near: number; // steps, towards the viewer
  jump: number; // how high: 1 is a jump, 0 stays on the ground
  times: number; // jumps
  to?: number; // or how near: 0 to be seen whole, 1 close
  // Or the way she faces, whichever way that is now: 0 is to the viewer, 180
  // away.
  face?: number;
  own?: boolean; // she does it by herself: nobody has turned her away
};
// Her weight goes too far: which foot goes where, x and z in the room, in how many
// seconds. Meanwhile her weight is there and goes so fast, away from what carries
// her; soon is the square root of its height over 9.81.
type Flat = readonly [number, number];
export type Caught = {
  side: Side;
  foot: Flat;
  left: number;
  is: Flat;
  goes: Flat;
  from: Flat;
  soon: number;
};
// Where a foot comes down on a beat, from beside the other one, in steps; how high it
// is there in legs, and whether it carries her.
export type Put = { out: number; ahead: number; up: number; carries: boolean };
export type Tread = { left?: Put; right?: Put; air?: boolean };
export type Eyes = {
  to?: "you" | "hand";
  turn: number;
  up: number;
  lids?: number; // 1 is closed
  sign?: boolean; // made to be seen
};
export type Face = {
  shapes: Record<string, number>;
  // For a character without the detailed shapes.
  presets: Record<string, number>;
  lids: number;
  sign?: boolean; // made to be seen
  wink?: Side | "either";
};
// How to look, when it is said in words.
export type Look = {
  side?: number; // from which side of her, in degrees: 90 is her left
  either?: boolean; // or from the opposite one, if that is nearer
  up?: number; // from how far above, in degrees
  near?: number; // so many steps nearer
  at?: Shows | "whole";
  usual?: boolean; // as it was before anybody touched it
};
export type Shows = "face" | "hands" | "left" | "right" | "feet";
export type Score = {
  left?: Hand;
  right?: Hand;
  head?: Pose;
  eyes?: Eyes;
  face?: Face;
  body?: Pose;
  go?: Go;
  feet?: Tread;
  feel?: Partial<Feel>;
  view?: Look; // where she is looked at from
  draw?: string; // SVG that she draws on her board and shows, "" to put it away
};
// While a step lasts, each of its tracks goes on by itself and begins again when
// it is through.
export type Step = { score: Score; seconds?: number; tracks?: Step[][] };
export type Reading = {
  steps: Step[];
  onBeat: boolean;
  mood?: Score;
  ignored: string[];
  // The movements in it by name, for whoever wants to know later. How she
  // holds herself is seen on her.
  says: string;
};
