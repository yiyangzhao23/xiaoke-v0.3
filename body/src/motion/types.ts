// Her body as the rest of the program has it: what a frame of her is, and in one
// place all that she can be asked (Motion). Lengths are in metres, times in seconds,
// angles in degrees; x is her left, y is up and z her front.
import type { Quat, Vec } from "../maths/index.ts";
import type { Caught, Feel, Lies, Pose, Rests, Side } from "../score/index.ts";
import type { At } from "../figure/index.ts";
import type { Ground, Legs } from "../legs/index.ts";
import type { HerFace } from "../face/index.ts";
import type { Picture, View } from "../view/index.ts";
import type { Room } from "../room/index.ts";
import type { Mine, Wanted } from "../arms/index.ts";
import type { Held } from "../items/index.ts";
import type { Parts, Report } from "./her/index.ts";
import type { Lines } from "./line/index.ts";

export type Frame = {
  // Each bone's own turn, from the T pose.
  bones: Record<string, Quat>;
  hips: Vec; // how far the hips have moved
  rests: Rests; // what of her is on the floor
  // How strong the muscles of a part are, 0 to 1; 1 where nothing is said.
  tone?: Record<string, number>;
  // The middle of her weight as seen from above, while it goes by the law it
  // falls by: where it is, how fast it goes, and the point on the floor that
  // carries it.
  weight?: Record<"at" | "goes" | "from", readonly number[]>;
  // Where she stands, to her left and towards the viewer from where she was
  // first, and the way she faces in degrees.
  ground: readonly [number, number, number];
  // How she is seen, when the window is known.
  picture?: Picture;
  // The eyes in the head, degrees, and how much further they go on purpose.
  gaze: { turn: number; up: number; past: { turn: number; up: number } };
  lids: readonly [number, number]; // left, right: 1 is closed
  shapes: Record<string, number>;
  presets: Record<string, number>;
  mouth: number; // how far speech opens it
  held: Held[]; // the things in her hands
};

// What was asked of her that holds now: points in the space of her bones.
export type AskedNow = Record<Side, Wanted | undefined> & {
  body: Pose | undefined;
  eyes: ReturnType<HerFace["asked"]>;
  // Where she is to stand, and the way she is to face.
  turn: number;
  x: number;
  z: number;
  moving: boolean;
};
// A place for a hand by its two names, and where it is now.
export type PlaceNow = { name: string; zh: string; point: Vec };

// Where things are in the present frame, for checks.
export type Inspected = {
  // What her hands may not go into: each from one point to another, so thick.
  solid: { on: string; r: number; at: [Vec, Vec] }[];
  // How deep a point is in her clothes.
  inside: (p: Vec) => number;
  arm: Parts["hands"]["arm"];
  body: Record<string, At>;
  feet: Ground["feet"];
  changing: boolean; // on her way down or up
  ground: ReturnType<Ground["stands"]>;
};

// All that she can be asked. Lines that she is given are Chinese or English words or
// a score, as language reads them.
export type Motion = {
  // ---- what she does
  // Gives her a line: at is when it begins, lasts for how long at least.
  play: Lines["play"];
  // A drawing that is still being written: its line so far, always one that can be
  // read, and whether more is coming. The first of them begins it. What else is in
  // the last one she does when she has it.
  grows: Lines["grows"];
  // How long a line keeps her busy, if next follows without a word between.
  takes: Lines["takes"];
  // How she feels until it is said again: words, or a score.
  mood: (input: unknown) => ReturnType<Lines["play"]>;
  // How fast, large, soft and lively she is: each is 1 when nothing is changed.
  knobs: (own: Partial<Feel>) => void;
  // How loud she speaks at the moment, and whether she listens.
  speak: (loudness: number) => void;
  listen: (on: boolean) => void;
  // Everything ends now, softly.
  stop: () => void;

  // ---- how she is then
  // The whole of her at a time; it is to be asked for later and later times.
  frame: (t: number) => Frame;

  // ---- where she is, and what her weight does
  // The room she is in, before anybody sees her there.
  enter: (room: Pick<Room, "floor" | "start">) => void;
  // Her weight goes too far: a foot gets there in time, her weight goes as it
  // really does until then, and there she stays. It may be said again with
  // something better. On her knees she cannot, nor in a jump: gives whether.
  caught: (how: Caught) => boolean;
  // Where her weight really is, and how fast it goes, as seen from above: what
  // she plans goes on from there.
  is: Legs["is"];
  // How far past her feet the line at her waist can hold her.
  helped: Legs["helped"];
  // She has fallen and lies still: where her hips are in the room, and how they are
  // turned. Whatever she was doing is over, and from now on she lies there, along
  // the same line; from there she gets up like from any other posture. Gives
  // which part of her is down.
  fell: (hips: { p: Vec; q: Quat }) => { lies: Lies };

  // ---- how she is seen
  // Where the viewer is, and what can be seen of her from there.
  watch: View["watch"];
  // How near she is seen from now on, 0 whole, 1 from the waist up.
  stand: (close: number, atOnce?: boolean) => void;
  // The player moves the view: nearer by that much, round her and up by so
  // many degrees, or back to how it was.
  approach: (by: number) => void;
  turnView: View["turn"];
  resetView: () => void;

  // ---- what she can tell
  // What became of the lines, each thing once.
  reports: () => Report[];
  // The movements that are going on, by name.
  doing: () => string;
  // What was asked of her that holds now, for whoever wants to compare it
  // with what she does.
  asked: () => AskedNow;
  // What she has in her hands.
  holds: () => Mine;
  // Where the places for a hand are at the moment.
  places: (side: Side) => PlaceNow[];
  // For checks only.
  inspect: () => Inspected;
};
