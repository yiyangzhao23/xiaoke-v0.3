// Where her feet come down and when, planned ahead: for a walk and a turn from the
// way she goes (follow.ts), for a dance from its own track (dance.ts), and to save
// her when her weight goes too far (caught.ts). Here each foot goes along its plan (plan.ts),
// frame by frame.
import { clamp, ease } from "../../maths/index.ts";
import type { Caught, Side } from "../../score/index.ts";
import { flights, stood, weights } from "./carries.ts";
import { caught, type Catch } from "./caught.ts";
import { createDance, type Dance } from "./dance.ts";
import { createFollow, type Follow } from "./follow.ts";
import { createPlan, sides, type Plan, type Spot, type Ways } from "./plan.ts";

export type Feet = Omit<Plan, "last" | "inAir"> &
  Follow &
  Pick<Dance, "dance" | "centre"> & {
    // Her weight goes too far: one foot is there in time, and the other one comes beside.
    caught: (t: number, how: Caught) => Catch;
    // Both feet at this moment, with her so high in the air.
    frame: (t: number, high: number) => void;
    // How much of her each foot has at a time, and where it stands then.
    weights: (t: number) => Record<Side, number>;
    stood: (side: Side, t: number) => Spot;
    // The times when nothing carries her.
    flights: (from: number) => { up: number; down: number }[];
  };

// Her feet, where she stands and goes as the ways say.
export function createFeet(ways: Ways): Feet {
  const { long } = ways;
  const plan = createPlan(ways);
  const { feet, drop, halt, leap, leaps, version } = plan;
  const { follow, pace } = createFollow(ways, plan);
  const { dance, centre, ends } = createDance(ways, plan);
  function frame(t: number, high: number) {
    for (const side of sides) {
      const f = feet[side];
      while (f.keys.length > 1 && f.keys[1].land <= t - 0.5) f.keys.shift();
      const k = [...f.keys].reverse().find((k) => k.leave <= t) ?? f.keys[0];
      const goal = [...k.to, k.up];
      if (f.begun !== k) {
        f.way.leaves(k.leave);
        // In the middle of a step it goes on from as high as it is.
        f.from = { on: f.on, high: f.arc, at: t };
      }
      f.begun = k;
      const { from } = f;
      const goes = 1 - ease((t - from.at) / Math.max(0.05, k.land - from.at));
      const [x, z, yaw, up] = f.way.to(goal, k.land, t);
      const u = clamp((t - k.leave) / (k.land - k.leave), 0, 1);
      const steps = u < 1 && !k.slides ? Math.sin(Math.PI * u) ** 2 : 0;
      const on = (f.on = Math.max(steps, from.on * goes));
      f.arc = Math.max(k.arc * steps, from.high * goes);
      f.at = [x, z, yaw];
      f.lift = Math.max(0, up) + f.arc + high;
      f.lasts = u < 1 ? k.land - k.leave : 0;
      f.off = Math.max(
        on,
        ease(Math.max(0, up) / (0.04 * long)),
        k.falls ? on : 0,
      );
      f.toes = 16 * on + 24 * ease(Math.max(0, up) / (0.1 * long));
    }
  }

  return {
    ...{ feet, drop, halt, leap, leaps, version },
    ...{ follow, pace, dance, centre, frame },
    caught(t, how) {
      ends();
      return caught(ways, plan, t, how);
    },
    weights: (t) => weights(feet, t),
    stood: (side, t) => stood(feet[side], t),
    flights: (from) => flights(feet, from),
    place(at) {
      plan.place(at);
      ends();
    },
  };
}
