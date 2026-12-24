// The numbers of a body that moves: what its parts are like, how they are now, and
// what is worked out in a step. One long array for each quantity, so that nothing
// is made anew while it moves. Part i has its three numbers from 3 * i on, its
// turn from 4 * i, its six from 6 * i and its matrix from 9 * i.
//
// Nothing is worked out here: see tree.ts for the order in which the others do it.
import type { Part } from "../../figure/index.ts";
import type { Vec } from "../../maths/index.ts";

export const gravity = 9.81;

type Numbers = Float64Array;

export type State = {
  readonly n: number; // how many parts
  // ---- what the parts are like, at rest
  readonly parent: Int32Array;
  readonly mass: Numbers;
  readonly across: Numbers; // how hard a part is to turn across its long way,
  readonly longer: Numbers; // and how much harder about it
  readonly from: Numbers; // from its parent's joint to its own
  readonly middle: Numbers; // from its joint to its middle of weight
  readonly axis: Numbers; // the way it is long
  // ---- how it is: where the first part is, and how every part is turned and
  // spins, as seen from outside. Where the other parts are follows.
  readonly turn: Numbers;
  readonly spin: Numbers;
  readonly at: Numbers;
  readonly speed: Numbers; // of its joint
  // ---- worked out anew in every step
  readonly R: Numbers; // its turn as a matrix
  readonly arm: Numbers; // from its parent's joint to its own
  readonly mid: Numbers; // from its joint to its middle of weight
  readonly long: Numbers; // the way it is long, as seen from outside
  // What it takes to speed a part up, with all that hangs on it: moment and
  // force are I, H, H' and M times how its spin and its joint speed up, and
  // needs is what they are when it does not. I and M: xx xy xz yy yz zz.
  readonly I: Numbers;
  readonly H: Numbers;
  readonly M: Numbers;
  readonly needs: Numbers;
  // What acts from outside: so much, and by how much less when its joint speeds up.
  readonly acts: Numbers;
  readonly Hs: Numbers;
  readonly Ms: Numbers;
  readonly bent: Numbers; // the pull at its joint,
  readonly gives: Numbers; // and by how much less when it turns quicker
  readonly round: Numbers; // how it spins in the middle of the step
  // ---- what inwards.ts leaves for outwards.ts
  readonly Mr: Numbers; // what is left of M for the part in front
  readonly E: Numbers; // the inverse of I, and that times H
  readonly EH: Numbers;
  readonly free: Numbers; // and of what moves the first part, which hangs on nothing
  // ---- what comes of it: how its spin and its joint speed up
  readonly rush: Numbers;
};

// The parts at rest, where they were measured.
export function createState(parts: readonly Part[]): State {
  const n = parts.length;
  const each = (k: number) => new Float64Array(k * n);
  const [from, middle, axis] = [each(3), each(3), each(3)];
  parts.forEach((p, i) => {
    const hangs = p.parent < 0 ? p.at : parts[p.parent].at;
    for (let k = 0; k < 3; k++) {
      from[3 * i + k] = p.at[k] - hangs[k];
      middle[3 * i + k] = p.middle[k];
      axis[3 * i + k] = p.axis[k];
    }
  });
  const [turn, at] = [each(4), each(3)];
  for (let i = 0; i < n; i++) turn[4 * i + 3] = 1;
  parts[0].at.forEach((v, k) => (at[k] = v));
  return {
    n,
    parent: Int32Array.from(parts, (p) => p.parent),
    mass: Float64Array.from(parts, (p) => p.mass),
    across: Float64Array.from(parts, (p) => p.across),
    longer: Float64Array.from(parts, (p) => p.along - p.across),
    ...{ from, middle, axis, turn, at },
    ...{ spin: each(3), speed: each(3) },
    ...{ R: each(9), arm: each(3), mid: each(3), long: each(3) },
    ...{ I: each(6), H: each(9), M: each(6), needs: each(6) },
    ...{ acts: each(6), Hs: each(9), Ms: each(6) },
    ...{ bent: each(3), gives: each(1), round: each(3) },
    ...{ Mr: each(6), E: each(6), EH: each(9), free: new Float64Array(6) },
    rush: each(6),
  };
}

// Three numbers of part i.
export const read = (v: Float64Array, i: number): Vec => [
  v[3 * i],
  v[3 * i + 1],
  v[3 * i + 2],
];
