// What her body is like: how long, how thick, and where every part of her is at the
// moment, in the space of the figure as it was measured. What she weighs is in
// weight.ts.
import {
  add,
  back,
  between,
  clamp,
  ease,
  mix,
  mul,
  size,
  slerp,
  sub,
  turned,
  zero,
  type Quat,
  type Vec,
} from "../maths/index.ts";
import type { Figure } from "./figure.ts";

/** Where a bone is, and how it is turned. */
export type At = { p: Vec; q: Quat };
/** A round part of her: thick by r all along the line from a to b on a bone. */
export type Ball = { on: string; a: Vec; b: Vec; r: number };
export type Shape = {
  readonly figure: Figure;
  readonly J: Figure["joint"];
  readonly W: number; // shoulder width
  readonly H: number; // the unit for places on her head
  readonly deep: number; // what a line calls 1 down, or up on her toes
  readonly middle: Vec; // between her shoulders
  readonly eyes: Vec;
  // How long her limbs are.
  readonly upper: number;
  readonly fore: number;
  readonly thigh: number;
  readonly shin: number;
  readonly solid: readonly Ball[]; // where her hands may not go
  // Where each bone is and how it is turned, in the present frame.
  readonly body: Record<string, At>;
  // From a place on a bone as it was measured to where that is now, and back.
  seat(name: string, local: Vec): Vec;
  unseat(name: string, p: Vec): Vec;
  // Puts a bone where its parent has it, with a turn of its own.
  grow(name: string, parent: string, q: Quat): void;
  placed(ball: Ball): [Vec, Vec]; // both ends of a ball as they are now
  // How far a point is inside her clothes, and the way out, level.
  inside(p: Vec, spare: number): Vec;
};

// Her shape from her measures. motion moves its bones, one after the other.
export function createShape(figure: Figure): Shape {
  const J = figure.joint;
  const W = J.leftUpperArm[0] - J.rightUpperArm[0]; // shoulder width
  const middle = between(J.leftUpperArm, J.rightUpperArm, 0.5);
  const H = figure.eyes[1] - J.neck[1]; // the unit for places on her head
  const eyes: Vec = [0, figure.eyes[1], J.head[2]];
  const upper = size(sub(J.leftLowerArm, J.leftUpperArm));
  const fore = size(sub(J.leftHand, J.leftLowerArm));
  const thigh = size(sub(J.leftLowerLeg, J.leftUpperLeg));
  const shin = size(sub(J.leftFoot, J.leftLowerLeg));
  // What a line calls 1 down, or up on her toes: a part of the length of her legs.
  const deep = 0.26 * (thigh + shin);
  // Where her hands may not go, by proportion.
  const solid: Ball[] = [
    {
      on: "head",
      a: add(eyes, [0, -0.12 * H, 0.05 * H]),
      b: add(eyes, [0, 0.3 * H, 0.0 * H]),
      r: 0.68 * H,
    },
    { on: "neck", a: J.neck, b: J.head, r: 0.3 * H },
  ];
  // Her body and clothes at a height: a flat round shape. Between the
  // measured heights it is in between, and it ends at the neck.
  const bands = figure.bands;
  function outline(y: number) {
    const last = bands.length - 1;
    let k = bands.findIndex((b) => y > b.y);
    if (k < 0) k = last;
    const upperBand = bands[Math.max(0, k - 1)],
      lowerBand = bands[k];
    const t =
      upperBand === lowerBand
        ? 0
        : clamp((upperBand.y - y) / (upperBand.y - lowerBand.y), 0, 1);
    const at = (n: "front" | "back" | "side") =>
      mix(upperBand[n], lowerBand[n], t);
    const open01 =
      1 -
      Math.max(
        ease((y - bands[0].y) / (0.5 * W)),
        ease((bands[last].y - 0.6 * W - y) / (0.8 * W)),
      );
    return { front: at("front"), back: at("back"), side: at("side"), open01 };
  }
  // How far a point is inside her clothes, and the way out, level.
  function inside(p: Vec, spare: number): Vec {
    const low = ease(
      (J.chest[1] - p[1]) / Math.max(0.01, J.chest[1] - J.hips[1]),
    );
    const rest = between(unseat("upperChest", p), unseat("hips", p), low);
    const { front, back: behind, side, open01 } = outline(rest[1]);
    if (open01 <= 0) return zero;
    const r = (front - behind) / 2;
    const half = Math.max(0, side - r);
    const cx = clamp(rest[0], -half, half);
    const cz = (front + behind) / 2;
    const d = Math.hypot(rest[0] - cx, rest[2] - cz);
    const deep = r * open01 + spare - d;
    if (deep <= 0) return zero;
    const out: Vec =
      d > 1e-6
        ? [((rest[0] - cx) / d) * deep, 0, ((rest[2] - cz) / d) * deep]
        : [0, 0, deep];
    return turned(slerp(body.upperChest.q, body.hips.q, low), out);
  }

  const body: Record<string, At> = {};
  const seat = (name: string, local: Vec): Vec =>
    add(body[name].p, turned(body[name].q, sub(local, J[name])));
  const unseat = (name: string, p: Vec): Vec =>
    add(J[name], turned(back(body[name].q), sub(p, body[name].p)));
  const grow = (name: string, parent: string, q: Quat) => {
    body[name] = {
      p: seat(parent, J[name]),
      q: mul(body[parent].q, q),
    };
  };
  const placed = (ball: Ball): [Vec, Vec] => [
    seat(ball.on, ball.a),
    seat(ball.on, ball.b),
  ];
  return {
    deep,
    ...{ figure, J, W, H, middle, eyes, upper, fore, thigh, shin },
    ...{ solid, body, seat, unseat, grow, placed, inside },
  };
}
