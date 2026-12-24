// Standing on her feet, upright or deep down in her knees: where a foot is under its
// hip, and how high her hips are. Where the feet stand: ../ground/.
import { add, between, clamp, ease, mix, type Vec } from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";
import type { Shape } from "../../figure/index.ts";
import type { Ground } from "../ground/index.ts";
import { sides, type Resting } from "../rests/index.ts";
import type { Kneeling } from "./kneeling.ts";
import { hangs, type Hips, type Measures } from "./measures.ts";

// Where her weight is to be, to her left and ahead, and how much further to her left
// it is going to be.
export type Goal = { x: number; leads: number };
export type Standing = {
  frame: (dt: number) => void; // a new frame begins
  // A foot under its hip: where, which way and how far its toes point down.
  leg: (
    side: Side,
    c: Resting,
    h: Hips,
    hip: Vec,
    goal: Goal,
  ) => ReturnType<Ground["sole"]>;
  // How high her hips are over p: as high as she wants and her legs reach.
  hips: (c: Resting, h: Hips, p: Vec) => number;
  sits: () => number; // how far she is down on the floor between her feet, 0 to 1
};

// Standing, for legs of her measures.
export function createStanding(
  her: Shape,
  ground: Pick<Ground, "step" | "sole" | "feet">,
  kneeling: Pick<Kneeling, "leg">,
  { long, seatHigh }: Measures,
): Standing {
  const { J } = her;
  // How far her weight is to a foot's side, and was in the last frame.
  const overs = { left: { is: 0, was: 0 }, right: { is: 0, was: 0 } };
  let frameTime = 1 / 60;
  let sits = 0;
  return {
    frame(dt) {
      frameTime = dt;
      for (const side of sides) overs[side].was = overs[side].is;
    },
    leg(side, c, { rise, lift }, hip, { x, leads }) {
      // How deep she is, for the heel of a foot that stays under her.
      const before = ground.step(side, c.still).at[2] - J[side + "Foot"][2];
      const under = 1 - ease((4 * before) / long);
      const deep = mix(rise, -2.6 * under, c.low);
      const s = side === "left" ? 1 : -1;
      // A foot that she is about to come over is not one that she has left.
      const soon = c.still ? x : x + leads;
      const over =
        (s > 0 ? Math.max(x, soon) : Math.min(x, soon)) /
        Math.abs(J.leftFoot[0]);
      // Its heel takes a moment to come up or down.
      if (!c.still) {
        const [was, most] = [overs[side].was, 9 * frameTime];
        overs[side].is = was + clamp(clamp(over, -2, 2) - was, -most, most);
      }
      return ground.sole(
        side,
        c.still ? over : overs[side].is,
        lift * (1 - c.low),
        deep,
        hip,
        c.still,
      );
    },
    hips(c, h, p) {
      const wish = J.hips[1] + h.high;
      let stands = wish;
      let least = 0;
      for (const side of sides) {
        const hip = add([p[0], 0, p[2]], hangs(her, h, side));
        const k = c[side];
        const lift = h.lift * (1 - c.low);
        const stand = ground.sole(side, 0, lift, h.rise, hip, c.still);
        const at = between(stand.at, kneeling.leg(side, c).foot, k);
        const flat = Math.hypot(hip[0] - at[0], hip[2] - at[2]);
        const top =
          at[1] + Math.sqrt(Math.max(0, (long * 0.9985) ** 2 - flat ** 2));
        // A foot in the air holds nothing back, and the more it is down the more.
        const off = c.still ? 0 : ground.feet[side].off * (1 - k);
        stands = Math.min(stands, mix(Math.min(wish, top - hip[1]), wish, off));
        // No lower than a folded leg, if her foot is under her.
        const folded = Math.sqrt(Math.max(0, (0.2 * long) ** 2 - flat ** 2));
        const under = (1 - off) * (1 - ease((flat / long - 0.15) / 0.05));
        least = Math.max(least, (at[1] + folded - hip[1]) * under);
      }
      // With her feet as far to both sides as they go she comes down to the floor.
      const feet = sides.map((side) => ground.step(side, c.still).at[0]);
      const sat = ease(((feet[0] - feet[1]) / long - 1.9) / 0.15) * (1 - c.low);
      if (!c.still) sits = sat;
      const floor = seatHigh - hangs(her, h, "left")[1];
      return Math.max(mix(stands, floor, sat), least);
    },
    sits: () => sits,
  };
}
