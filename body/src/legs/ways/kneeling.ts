// Kneeling and sitting: a knee on the floor and the foot that lies behind it, and
// her hips over them, or back and down to the floor beside her heels.
import {
  about,
  add,
  clamp,
  degree,
  ease,
  mix,
  turned,
  type Vec,
} from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";
import type { Shape } from "../../figure/index.ts";
import type { Ground } from "../ground/index.ts";
import { sides, type Resting } from "../rests/index.ts";
import { hangs, kneeAhead, type Hips, type Measures } from "./measures.ts";

export type Kneeling = {
  // A leg that kneels, and which way it lies, in degrees.
  leg: (side: Side, c: Resting) => { knee: Vec; foot: Vec; yaw: number };
  // Where her hips are, if they would like to be over p and are so high while she
  // stands; and how far ahead her knees are.
  hips: (
    c: Resting,
    h: Hips,
    p: Vec,
    stands: number,
  ) => { at: Vec; knee: number };
};

// Kneeling and sitting, for legs of her measures.
export function createKneeling(
  her: Shape,
  ground: Pick<Ground, "step">,
  measures: Measures,
): Kneeling {
  const { thigh, shin } = her;
  const { long, kneeHigh, footHigh, seatHigh } = measures;
  function leg(side: Side, { seat, fold, still }: Resting) {
    const s = side === "left" ? 1 : -1;
    const { at, yaw, lift } = ground.step(side, still);
    const round = about([0, 1, 0], yaw * degree);
    // Her feet make room before she is between them.
    // They are lifted for it, and put down.
    const way = clamp(1.35 * seat, 0, 1);
    // Sitting, her knees are to one side and both feet to the other one, one leg on
    // the other.
    const out = 66 * fold * ease((way - 0.03) / 0.85) * degree;
    const up = 0.07 * long * ease(4 * way) * ease(4 * (1 - way));
    const over = s === fold ? 0.115 * long * ease(way) : 0;
    const falls = footHigh - kneeHigh - over;
    const flat = Math.sqrt(shin ** 2 - falls ** 2);
    const knee = add(
      [at[0], kneeHigh + lift + over, at[2]],
      turned(round, [
        (s === fold ? -0.233 : -0.28) * fold * long * seat,
        0,
        kneeAhead(measures),
      ]),
    );
    const foot = add(
      knee,
      turned(round, [Math.sin(out) * flat, falls + up, -Math.cos(out) * flat]),
    );
    return { knee, foot, yaw: yaw - out / degree };
  }
  function hips(c: Resting, h: Hips, p: Vec, stands: number) {
    let bears = 0;
    let knee = 0; // how far ahead they are, and how far beside her hips
    let beside = 0;
    for (const side of sides) {
      const from = hangs(her, h, side);
      const hip = add([p[0], 0, p[2]], from);
      const down = leg(side, c).knee;
      const much = c[side] + 1e-4;
      bears += much;
      knee += much * (down[2] - from[2]);
      beside += much * Math.abs(down[0] - hip[0]);
    }
    knee /= bears;
    const below =
      (hangs(her, h, "left")[1] + hangs(her, h, "right")[1]) / 2 - kneeHigh;
    const reach = Math.sqrt(
      thigh ** 2 - Math.min(0.8 * thigh, beside / bears) ** 2,
    );
    const over = clamp(p[2], knee - 0.9 * reach, knee);
    const top = Math.sqrt(reach ** 2 - (knee - over) ** 2);
    const wants = Math.max(0.42 * thigh, thigh + her.deep * h.rise * c.sinks);
    // On her way to lie on her front she does not sit.
    const seat = c.lies && c.way === "front" ? 0 : c.seat;
    const y = mix(Math.min(top, wants), seatHigh - kneeHigh, seat);
    const z = y < top ? knee - Math.sqrt(reach ** 2 - y ** 2) : over;
    const at: Vec = [p[0], mix(stands, y - below, c.low), mix(p[2], z, c.low)];
    return { at, knee };
  }
  return { leg, hips };
}
