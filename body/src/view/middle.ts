// The point of the floor in the middle of the picture. She may walk about in the
// picture; before she leaves it, it goes with her.
import { clamp } from "../maths/index.ts";

type Flat = readonly [number, number]; // x and z
export type Middle = {
  // She comes to the middle, to go round her.
  comes: () => void;
  // One frame: she stands on that spot, right is the way to the right of the
  // picture, and so far from the middle she may be. Gives the middle.
  frame: (
    dt: number,
    stands: Flat,
    right: Flat,
    room: number,
  ) => readonly number[];
};

// How far a point is to the right.
export const along = ([x, z]: readonly number[], right: Flat): number =>
  x * right[0] + z * right[1];

// The middle of one view: she begins in it.
export function createMiddle(): Middle {
  let aside = 0; // how far to the right of the middle she is
  let spot: Flat = [0, 0];
  let middles = false;
  return {
    comes: () => void (middles = true),
    frame(dt, stands, right, room) {
      aside += along([stands[0] - spot[0], stands[1] - spot[1]], right);
      spot = stands;
      const stays = middles ? 0 : clamp(aside, -room, room);
      aside += (stays - aside) * (1 - Math.exp(-4 * dt));
      if (Math.abs(aside) < 0.01) middles = false;
      return [spot[0] - aside * right[0], spot[1] - aside * right[1]];
    },
  };
}
