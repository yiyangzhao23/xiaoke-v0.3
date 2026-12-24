// A foot as she herself has it: where it is on its way or stands, and how its heel
// comes up. When and where it goes, ../feet/ says.
import { clamp, degree, ease, size, sub, type Vec } from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";
import type { Shape } from "../../figure/index.ts";
import type { Foot } from "../feet/index.ts";
import type { Home } from "./home.ts";
import type { Place } from "./place.ts";

// Where her ankle is, how the foot is turned and how far its toes point down, both
// in degrees, and how high it is lifted.
export type Step = { at: Vec; yaw: number; toes: number; lift: number };
export type Soles = {
  // A foot on its way, or where it will rest.
  step: (side: Side, still?: boolean) => Step;
  // With her whole weight on one foot, the heel of the other one comes up and
  // the ball of it stays where it is. Deep down both do. Lift takes a foot off
  // the ground: over 0 the left one. On her way the heel also comes up when she
  // has gone past the foot: hip is where that hip would like to be.
  sole: (
    side: Side,
    over: number, // how far her weight is to a side, 1 is over the left foot
    lift: number,
    rise: number,
    hip: Vec,
    still?: boolean,
  ) => Omit<Step, "lift">;
  // Her knees give a little while she walks: how much, 0 to 1.
  loose: () => number;
  frame: (dt: number) => void;
};

// Her feet as she herself has them.
export function createSoles(
  { J, thigh, shin, deep }: Shape,
  { own, stands }: Pick<Place, "own" | "stands">,
  { spot }: Pick<Home, "spot">,
  feet: Record<Side, Foot>,
): Soles {
  let loose = 0;
  function step(side: Side, still = false): Step {
    const high = J[side + "Foot"][1];
    if (still) {
      const [x, z, yaw] = spot(side, [0, 0, 0]);
      return { at: [x, high, z], yaw, toes: 0, lift: 0 };
    }
    const { at, lift, toes } = feet[side];
    const p = own([at[0], high + lift, at[1]]);
    return { at: p, yaw: at[2] - stands()[2], toes, lift };
  }
  function sole(
    side: Side,
    over: number,
    lift: number,
    rise: number,
    hip: Vec,
    still = false,
  ): Omit<Step, "lift"> {
    const { at, yaw, toes } = step(side, still);
    const s = side === "left" ? 1 : -1;
    const long = thigh + shin;
    const high = Math.max(0, lift * s) * (1 - loose);
    const out = high ** 2 / (high + 0.05); // up from the floor, and then away
    const free = Math.max(
      ease((-over * s - 0.5) / 0.9),
      1.2 * ease((-1.3 - rise) / 1.2),
    );
    const [x, , z] = sub(hip, at);
    const past = Math.max(
      0,
      z * Math.cos(yaw * degree) + x * Math.sin(yaw * degree),
    );
    const beside = x * Math.cos(yaw * degree) - z * Math.sin(yaw * degree);
    const rolls =
      loose *
      ease(Math.hypot(past, beside) / (0.25 * long)) *
      ease((size(sub(hip, at)) / long - 0.975) / 0.07);
    const ball = 0.13 * long; // from the ankle, ahead
    const ankle = J[side + "Foot"][1];
    // On her toes: so far that her ankles are as much higher as she wants to be.
    const tall = Math.atan2(ankle, ball);
    const reach = Math.hypot(ball, ankle);
    const up =
      Math.asin(clamp((ankle + deep * Math.max(0, rise)) / reach, 0, 0.99)) -
      tall;
    const heel =
      Math.max(24 * free, 42 * rolls, up / degree) *
      (1 - feet[side].off) *
      degree;
    const ahead = ball * (1 - Math.cos(heel)) + ankle * Math.sin(heel);
    return {
      at: [
        at[0] + ahead * Math.sin(yaw * degree) - 0.08 * s * out * long,
        at[1] +
          ball * Math.sin(heel) -
          ankle * (1 - Math.cos(heel)) +
          0.56 * high * long,
        at[2] + ahead * Math.cos(yaw * degree) + 0.34 * out * long,
      ],
      yaw,
      toes: toes + heel / degree + 20 * high,
    };
  }
  return {
    ...{ step, sole },
    loose: () => loose,
    frame(dt) {
      const walks = feet.left.lasts || feet.right.lasts ? 1 : 0;
      loose += (walks - loose) * (1 - Math.exp(-dt / 0.12));
    },
  };
}
