// Lying: how she is turned, where her legs are and how high her hips. How she gets
// there is in ../rests/; how her arms lie, in ../../arms/.
import {
  about,
  add,
  between,
  degree,
  ease,
  mul,
  times,
  turned,
  type Quat,
  type Vec,
} from "../../maths/index.ts";
import type { Lies, Side } from "../../score/index.ts";
import type { Shape } from "../../figure/index.ts";
import { sideways, type Resting } from "../rests/index.ts";
import type { Measures } from "./measures.ts";

// How she is turned from standing, how much her trunk is bent up there, how
// straight her legs are, and how high her hips lie.
type Way = {
  turn: Quat;
  lean: number;
  side: number;
  straight: number;
  high: number;
};
const ways: Readonly<Record<Lies, Way>> = {
  back: {
    ...{ turn: about([1, 0, 0], -88 * degree), lean: 0, side: 0 },
    ...{ straight: 0.97, high: 0.125 },
  },
  front: {
    ...{ turn: about([1, 0, 0], 88 * degree), lean: -38, side: 0 },
    ...{ straight: 0.985, high: 0.09 },
  },
  left: {
    ...{ turn: about([0, 0, 1], -84 * degree), lean: 0, side: -52 },
    ...{ straight: 0.88, high: 0.17 },
  },
  right: {
    ...{ turn: about([0, 0, 1], 84 * degree), lean: 0, side: 52 },
    ...{ straight: 0.88, high: 0.17 },
  },
};

// A leg that lies: where its foot is, how far it goes round on its way there, which
// way its knee points and how the foot is turned.
export type Bed = { foot: Vec; arc: Vec; front: Vec; sole: Quat };
export type Lying = {
  // How her trunk is turned and bent there.
  trunk: (way: Lies) => Readonly<Pick<Way, "turn" | "lean" | "side">>;
  // A leg from its hip, when her legs are so far out.
  leg: (side: Side, hip: Vec, c: Resting) => Bed;
  // Her hips: on the floor where she sat, or before her knees, which are so far
  // ahead.
  hips: (c: Resting, knee: number) => Vec;
};

// Lying, for legs of her measures.
export function createLying(
  { J, thigh, shin }: Shape,
  { long, kneeHigh, footHigh, seatHigh }: Measures,
): Lying {
  return {
    trunk: (way) => ways[way],
    leg(side, hip, { way: lain, fold, out }) {
      const { turn, straight } = ways[lain];
      const s = side === "left" ? 1 : -1;
      // On her back and on her front her ankles are together.
      const flat = !sideways(lain);
      const beside = flat ? 0.05 * long * s - J[side + "UpperLeg"][0] : 0;
      const at = add(
        hip,
        turned(turn, [beside, -straight * long, 0.02 * long]),
      );
      // On her front her knees stay on the floor when her hips come up from it.
      const z =
        lain === "front"
          ? hip[2] -
            Math.sqrt(Math.max(0, thigh ** 2 - (hip[1] - kneeHigh) ** 2)) -
            0.999 * shin
          : at[2];
      // One leg lies on the other one.
      const upper = !flat && lain !== side;
      const high = footHigh + (upper ? 0.1 * long : 0);
      // They go round herself, not through her, and low: her knees stay beside her
      // on the floor until her legs are straight.
      const way = Math.sin(Math.PI * out);
      const before = flat ? 0 : 0.4;
      const low: Vec = [-fold, 0, 0.35];
      return {
        foot: [at[0], high, z],
        arc: times([0, flat ? 0.02 : 0.12, before], long * way),
        front:
          lain === "back"
            ? between(low, turned(turn, [0, 0, 1]), ease((out - 0.8) / 0.2))
            : turned(turn, [0, 0, 1]),
        sole: mul(
          turn,
          about([1, 0, 0], (lain === "front" ? 60 : 40) * degree),
        ),
      };
    },
    hips: ({ way }, knee) => [
      0,
      ways[way].high * long,
      knee +
        (way === "front"
          ? 0.95 * thigh
          : -Math.sqrt(thigh ** 2 - (seatHigh - kneeHigh) ** 2)),
    ],
  };
}
