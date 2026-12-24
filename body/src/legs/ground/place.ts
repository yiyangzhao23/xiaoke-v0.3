// Where she stands and which way she faces, on a smooth way to where she is going;
// and from the ground to where she herself has a point, and back.
import {
  about,
  add,
  clamp,
  degree,
  mix,
  turned,
  type Vec,
} from "../../maths/index.ts";
import { Follow } from "../../timing/index.ts";
import type { Shape } from "../../figure/index.ts";
import type { Spot } from "../feet/index.ts";

export type Way = { x: number; z: number; yaw: number };
export type Floor = { wide: number; deep: number };

export type Place = {
  post: Readonly<Way>; // where she is going
  heads: (to: Way) => void; // she is going there, though not on her way yet
  // On her way there, to be there in so many seconds; or only over the floor to
  // where she is going, and facing as before.
  aim: (to: Way, t: number, lasts: number) => void;
  slide: (t: number, lasts: number) => void;
  settle: (to: Way) => Way; // the nearest place on the floor of the room
  then: (t: number) => Spot; // where she stands at a time
  stands: () => Spot; // where she stands now
  turning: () => number; // degrees a second
  turns: () => boolean; // whether she still has to turn
  frame: (t: number, dt: number) => void;
  put: (spot: Spot) => void; // she is there at once
  enter: (room: Floor) => void;
  // From the ground to where she herself has it, and back.
  own: (p: Vec) => Vec;
  outside: (p: Vec) => Vec;
  // Ways are counted in steps: how long one is, and how far one place to stand
  // is from another. On her knees she turns in smaller steps.
  stride: number;
  far: (a: Spot, b: Spot) => number;
  low: () => number;
  down: (by: number) => void;
};

// Her place in the room, at first in the middle and facing the viewer.
export function createPlace({ W, thigh, shin }: Shape): Place {
  const stride = 0.4 * (thigh + shin);
  // Her hips go there on a smooth way, and her feet step after it: a foot on the
  // ground stays where it is.
  const place = new Follow([0, 0]);
  const faces = new Follow([0]);
  const post = { x: 0, z: 0, yaw: 0 };
  let floor: Floor = { wide: 6, deep: 6 };
  let stands: Spot = [0, 0, 0];
  let turning = 0;
  let low = 0;
  function aim({ x, z, yaw }: Way, t: number, lasts: number) {
    place.aim([x, z], t, lasts);
    faces.aim([yaw], t, lasts);
  }
  return {
    ...{ stride, post, aim },
    heads: (to) => void Object.assign(post, to),
    slide: (t, lasts) => place.aim([post.x, post.z], t, lasts),
    settle({ x, z, yaw }) {
      const [wide, deep] = [floor.wide / 2 - W, floor.deep / 2 - W];
      return { x: clamp(x, -wide, wide), z: clamp(z, -deep, deep), yaw };
    },
    then: (t) => [...place.then(t), ...faces.then(t)],
    stands: () => stands,
    turning: () => turning,
    turns: () => Math.abs(post.yaw - stands[2]) > 1,
    frame(t, dt) {
      const before = stands[2];
      stands = [...place.at(t), ...faces.at(t)];
      if (dt > 1e-4) turning = (stands[2] - before) / dt;
    },
    put(spot) {
      const [x, z, yaw] = spot;
      Object.assign(post, { x, z, yaw });
      stands = spot;
      aim(post, -99, 0.02);
    },
    enter: (room) => void (floor = room),
    own: ([x, y, z]) =>
      turned(about([0, 1, 0], -stands[2] * degree), [
        x - stands[0],
        y,
        z - stands[1],
      ]),
    outside: (p) =>
      add(turned(about([0, 1, 0], stands[2] * degree), p), [
        stands[0],
        0,
        stands[1],
      ]),
    far: (a, b) =>
      Math.hypot(a[0] - b[0], a[1] - b[1]) / stride +
      Math.abs(a[2] - b[2]) / mix(60, 25, low),
    low: () => low,
    down: (by) => void (low = by),
  };
}
