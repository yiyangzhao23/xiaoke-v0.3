// Jumping: down into the knees, up, and through the air with a real fall. What she
// is asked for in the middle of a jump waits until she is down. How high she is on
// the way: height.ts.
import { clamp, mix } from "../../maths/index.ts";
import type { Feel, Go } from "../../score/index.ts";
import type { View } from "../../view/index.ts";
import type { Shape } from "../../figure/index.ts";
import type { Feet } from "../feet/index.ts";
import type { Place } from "./place.ts";

export type Jumps = {
  jumping: (t: number) => boolean;
  // Does that at once, or when she is down.
  whenDown: (t: number, then: (t: number) => void) => void;
  // Off to where she is going. A turn or a way to go is shared out among the
  // jumps. Near is how near she is seen when she is there.
  jump: (t: number, go: Go, feel: Feel, near: number) => void;
  // Begins with what had to wait, if she is down.
  frame: (t: number) => void;
  ends: () => void;
};

// Her jumps, written into the plan of her feet.
export function createJumps(
  { thigh, shin }: Shape,
  { post, then, aim }: Place,
  steps: Feet,
  view: View,
): Jumps {
  let later: ((t: number) => void) | undefined;
  let lands = -9;
  const jumping = (t: number) => t < lands;
  function whenDown(t: number, then: (t: number) => void) {
    if (!jumping(t)) return then(t);
    later = then;
    lands = steps.drop(t);
  }
  function leave(
    t: number,
    { jump: high, times: n }: Go,
    feel: Feel,
    near: number,
  ) {
    const [x, z, yaw] = then(t + 0.12);
    aim({ x, z, yaw }, t, 0.3); // she stops for it
    const from = [x, z, yaw];
    const count = Math.max(n, Math.ceil(Math.abs(post.yaw - yaw) / 100));
    const top = 0.15 * (thigh + shin) * clamp(high * feel.size, 0.3, 2.4);
    const speed = Math.sqrt(2 * 9 * top);
    const deep = 0.085 * Math.sqrt(top / 0.13);
    // A foot that is on its way comes down beside her first.
    const down = steps.halt(t, from) - t;
    let at = t + Math.max(0.24 / feel.speed, down) + (2 * deep) / speed;
    for (let i = 1; i <= count; i++) {
      const land = at + (2 * speed) / 9;
      const to = [post.x, post.z, post.yaw].map((v, k) =>
        mix(from[k], v, i / count),
      );
      steps.leap(at, land, to);
      lands = land + 0.05;
      at = land + (3.7 * deep) / speed;
    }
    if (near !== view.near())
      view.aim(near, t + 0.3, Math.max(0.3, at - t - 0.4));
  }
  return {
    ...{ jumping, whenDown },
    jump: (t, go, feel, near) => whenDown(t, (t) => leave(t, go, feel, near)),
    frame(t) {
      if (!later || jumping(t)) return;
      const then = later;
      later = undefined;
      then(t);
    },
    ends() {
      later = undefined;
      lands = -9;
    },
  };
}
