// What of her rests on the floor, and the order in which that changes: down on one
// knee, then the other, then the seat, and up the other way round. When each part is
// due is worked out here; rests.ts lets them happen.
import { mix } from "../../maths/index.ts";
import type { Lies, Rests, Side } from "../../score/index.ts";

export const sides = ["left", "right"] as const;
export const onFeet: Rests = { left: "foot", right: "foot", seat: false };

// How far she has come, 0 to 1 for each: a knee that is down is 1, and so is a
// seat. Low is how far her hips have come down from standing to where her knees
// hold them, and sinks how far they go lower there if she wants it. When she lies,
// out is how far her legs are laid out, and lies how far her trunk is down.
export type Part = Side | "low" | "seat" | "sinks" | "out" | "lies";
export type Carried = Readonly<Record<Part, number>>;
// The same with all that it takes to say where her legs are.
export type Resting = Carried & {
  readonly way: Lies; // the way she lies, or lay last
  readonly fold: number; // sitting, her feet are to her left, or right with -1
  readonly tilt: number; // the side her knees are turned to, by that
  // As she will be when all has come to rest, not as she is in this frame.
  readonly still: boolean;
};
// One part that goes to 0 or 1, from a time on.
export type Phase = { part: Part; goal: number; at: number; lasts: number };

export const parts: readonly Part[] = [
  ...(["left", "right", "low", "sinks", "seat", "out", "lies"] as const),
];
// A number for each part.
export const eachPart = (of: (part: Part) => number): Record<Part, number> => ({
  left: of("left"),
  right: of("right"),
  low: of("low"),
  sinks: of("sinks"),
  seat: of("seat"),
  out: of("out"),
  lies: of("lies"),
});

export const same = (a: Rests, b: Rests): boolean =>
  a.left === b.left &&
  a.right === b.right &&
  a.seat === b.seat &&
  a.lies === b.lies;
// Whether she is down: on a knee at least.
export const knelt = (r: Rests): boolean =>
  r.seat || r.left === "knee" || r.right === "knee";
// Whether she lies on a side.
export const sideways = (way: Lies): way is Side =>
  way === "left" || way === "right";

// How far each part has come when she rests like that.
export const settled = (to: Rests): Record<Part, number> => ({
  left: to.left === "knee" ? 1 : 0,
  right: to.right === "knee" ? 1 : 0,
  low: knelt(to) ? 1 : 0,
  sinks: knelt(to) ? 1 : 0,
  seat: to.seat ? 1 : 0,
  out: to.lies ? 1 : 0,
  lies: to.lies ? 1 : 0,
});

// One after the other, from however she is now: on her way to rest like `to`, with
// each part so far, and lying that way if she lies.
export function order(
  next: Rests,
  now: { to: Rests; is: Carried; way: Lies },
): Phase[] {
  const all: Phase[] = [];
  let at = 0;
  const goals = settled(now.to);
  const from = { ...now.is };
  const add = (part: Part, goal: number, full: number, then: number) => {
    const far = Math.abs(goal - from[part]);
    from[part] = goal;
    if (far < 0.02 && goals[part] === goal) return;
    all.push({
      part,
      goal,
      at: Math.max(0, at),
      lasts: mix(0.4, 1, far) * full,
    });
    at += then * mix(0.4, 1, far);
  };
  const down = knelt(next);
  // From lying one way to another she comes up between.
  const up = now.is.lies > 0.02 || now.is.out > 0.02;
  if (up && next.lies !== now.way) {
    goals.lies = goals.out = 1; // whatever was asked before
    add("lies", 0, 1.3, 0.5);
    add("out", 0, sideways(now.way) ? 1.3 : 1, next.lies ? 1.05 : 0.8);
    goals.lies = goals.out = 0;
  }
  // Upright on her knees while one of them moves, and then she may sink.
  all.push({ part: "sinks", goal: 0, at: 0, lasts: 0.5 });
  if (!next.seat) at += 0.35 * now.is.sinks;
  if (!next.seat) add("seat", 0, 0.8, 0.55);
  if (down) add("low", 1, 0.95, 0.05);
  for (const side of sides) if (next[side] === "knee") add(side, 1, 0.9, 0.6);
  // The knee that stays carries her while the other foot comes forward.
  for (const side of ["right", "left"] as const)
    if (next[side] === "foot") add(side, 0, 0.8, 0.5);
  if (!down) {
    at -= 0.6;
    add("low", 0, 1, 0);
  }
  if (next.seat) {
    at += 0.3;
    add("seat", 1, 1.1, next.lies ? 0.8 : 0);
  }
  // Her legs go out first, and her trunk after them.
  if (next.lies) {
    add("out", 1, sideways(next.lies) ? 1.5 : 1.1, 0.45);
    add("lies", 1, 1.4, 0);
  }
  const done = Math.max(...all.map((p) => p.at + p.lasts));
  if (down) all.push({ part: "sinks", goal: 1, at: done, lasts: 0.8 });
  return all;
}
