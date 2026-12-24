// The state of one arm: what it is asked to do, the way its hand is on, where it was
// in the last frames and where it is planned to be. Who changes it: ../going/ when a
// hand leaves for somewhere, ../moving/ in every frame.
import { add, still, times, type Quat, type Vec } from "../../maths/index.ts";
import type { Feel, Hand, Place, Side } from "../../score/index.ts";
import { Follow, Glide, even, type Cue } from "../../timing/index.ts";
import type { Shape } from "../../figure/index.ts";

export const sides = ["left", "right"] as const;

// Where an arm was in a frame, and how the hand sat on it.
export type Was = { wrist: Vec; elbow: Vec; bend: Quat };
export type Arm = {
  cue?: Cue<Hand>;
  anew?: boolean; // free, and there is a new mood to take up
  hand: Hand;
  feel: Feel;
  begun: number; // when the present goal was given
  travel: number;
  path: Glide; // direction from the shoulder (3) and distance (1)
  elbow: Glide; // the elbow, as an angle about the line to the hand
  wrist: Glide; // the hand against the forearm
  fingers: Follow;
  // To which side of that line the elbow belongs, and the line it was
  // worked out for.
  bulge: Vec;
  line: Vec;
  wristGoal: Quat;
  wide: number; // how far it has to turn, for the way it bends on the way
  vary: number;
  // The last two frames, to leave from: the newer one first.
  was: readonly [Was, Was];
  at: Vec; // the hand, for her eyes
  palm: Quat; // how it is turned
  roll: number; // of the hand against the forearm, in radians
  root: Vec; // the shoulder, as it is raised at the moment
  // What the wrist cannot turn to is made up for by the place of the hand.
  nearer: number; // how near to her a place in the open air is taken
  give: Quat;
  turn: Quat; // and what is in its way, by turning the hand
  part?: { is: Vec; belongs: Vec }; // the part that touches, and where
  aim?: { is: Vec; belongs: Vec }; // the same for a hand that touches nothing
  // Where it is going, as it was planned.
  goal?: { wrist: Vec; hand: Quat; elbow: Vec; fore: Quat };
  help: number[]; // what the rest of her does for it
  short: number;
  miss: number; // how far that part is from where it belongs
};

// What the present frame is, for whoever works it out: its time, and how long it
// lasts, in seconds.
export type Moment = { now: number; frameTime: number };
export type Arms = Readonly<Record<Side, Arm>>;
// A hand that nobody asks for anything hangs down.
export const beside: Place = {
  on: "arm",
  at: [0.235, -0.935, 0.085],
  loose: true,
  free: false,
};
export const rest: Hand = { at: beside };

// An arm that hangs beside her.
export function makeArm({ J, upper, fore }: Shape, side: Side): Arm {
  const s = side === "left" ? 1 : -1;
  const shoulder = J[side + "UpperArm"];
  const wrist = add(shoulder, times([0.235 * s, -0.935, 0.085], upper + fore));
  const elbow = add(shoulder, times([0.27 * s, -0.95, -0.12], upper));
  const was = { wrist, elbow, bend: still };
  return {
    hand: rest,
    feel: even,
    begun: -9,
    travel: 0.6,
    path: new Glide(4),
    elbow: new Glide(1),
    wrist: new Glide(3),
    fingers: new Follow([0.62, 0.8, 0.72, 0.66, 0.62, 0.15, 0, 0, 0]),
    bulge: [0, 0, -1],
    line: [0, -1, 0],
    wristGoal: still,
    wide: 0,
    vary: 0,
    was: [was, was],
    at: wrist,
    palm: still,
    roll: 0,
    root: shoulder,
    nearer: 1,
    give: still,
    turn: still,
    short: 0,
    help: [0, 0, 0, 0, 0, 0],
    miss: 0,
  };
}
