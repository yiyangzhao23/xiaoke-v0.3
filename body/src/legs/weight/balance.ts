// How she keeps her balance. A weight falls away from the place that carries it, the
// quicker the further off it is: every third of a second, or so, it is nearly three
// times as far. Where it would come to rest is the place plus its speed times that
// third of a second, and there is one place for that from which it never falls over:
// the average of all that is going to carry her, less and less the later it is. So
// she is over a foot before the other one leaves the floor, and hardly sways when it
// goes quickly. If she is elsewhere, because she has thought of something new, her
// feet press on that side until she is back, as far as they reach there, and as far
// as she is helped.
import { clamp, degree, ease, mix } from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";
import { nearestOn, type Flat, type Shape } from "../../figure/index.ts";
import type { Ground } from "../ground/index.ts";
import { sides, type Resting } from "../rests/index.ts";
import { kneeAhead, measure, type Hips } from "../ways/index.ts";
import type { Mass } from "./mass.ts";

type Point = readonly number[]; // x and z
// Her weight as it falls: where it is, how fast it goes, the point that carries it,
// and whether anything does.
export type Falls = { at: Point; goes: Point; from: Point; on: number };
export type Balance = {
  // One frame: where her weight is to be, as she herself has it, and how much
  // further to her left it is going to be.
  frame: (
    t: number,
    dt: number,
    h: Hips,
    c: Resting,
  ) => { at: Point; leads: number };
  // Where it comes to rest, as she herself has it.
  rest: (c: Resting, h: Hips) => Point;
  // Her weight is really there, and goes so fast.
  is: (at: Point, goes: Point) => void;
  // How far past her feet she is held, metres: without an end, unless it is said.
  helped: (far: number) => void;
  falls: Falls;
};

// Deep down her heels come up, and so they do when she is to be higher than her legs
// are long.
const heelsUp = (rise: number) =>
  clamp(1.2 * ease((-1.3 - rise) / 1.2) + ease(rise / 0.15), 0, 1);

type Contact = { at: Point; yaw: number; much: number; knee: number };
type Carries = { at: Point; on: number };
const air: Carries = { at: [0, 0], on: 0 };

// Her balance over what the ground says that carries her. Down is how far a knee is
// down at a time.
export function createBalance(
  her: Shape,
  ground: Pick<Ground, "weights" | "stood" | "own" | "step">,
  mass: Pick<Mass, "middle" | "ahead">,
  down: (side: Side, t: number) => number,
): Balance {
  const measures = measure(her);
  const { long } = measures;
  // The place that carries her: the middle of what is on the floor, or nothing
  // while she is in the air.
  function pressed(on: (side: Side) => Contact, h: Hips, low: number): Carries {
    let sum = 0;
    let at = [0, 0];
    // With her heels up it is under the balls of her feet.
    const toes = heelsUp(h.rise) * (1 - low);
    for (const side of sides) {
      const { at: foot, yaw: turned, much: has, knee } = on(side);
      const s = side === "left" ? 1 : -1;
      const up = clamp(5 * h.lift * s, 0, 1) * (1 - low);
      // A knee bears more than the foot that is set before it.
      const much = has * (1 - up) * mix(1, 3, knee);
      const far = mix(
        mix(mass.ahead, 0.13 * long, toes),
        kneeAhead(measures) - 0.04 * long,
        knee,
      );
      const yaw = turned * degree;
      at = [
        at[0] + much * (foot[0] + far * Math.sin(yaw)),
        at[1] + much * (foot[1] + far * Math.cos(yaw)),
      ];
      sum += much;
    }
    return sum > 1e-4 ? { at: [at[0] / sum, at[1] / sum], on: 1 } : air;
  }
  // The soles of the feet that carry her, as seen from above.
  function soles(t: number, h: Hips, low: number): Flat[] {
    const much = ground.weights(t);
    const heels = heelsUp(h.rise) * (1 - low);
    return sides.flatMap((side) => {
      if (much[side] < 0.005) return [];
      const [x, z, yaw] = ground.stood(side, t);
      const [c, d] = [Math.cos(yaw * degree), Math.sin(yaw * degree)];
      return [
        [-0.035, mix(-0.06, 0.12, heels)],
        [0.035, mix(-0.06, 0.12, heels)],
        [-0.035, 0.13],
        [0.035, 0.13],
        [0, 0.2],
      ].map(
        ([a, b]): Flat => [
          x + long * (a * c + b * d),
          z + long * (b * c - a * d),
        ],
      );
    });
  }

  const falls: Falls = { at: [0, 0], goes: [0, 0], from: [0, 0], on: 0 };
  let begun = false;
  let helped = Infinity;
  // What is going to carry her: the average, less and less the later it is.
  function average(now: Carries, at: (s: number) => Carries, T: number) {
    const each = 0.04;
    const to = 34;
    let [sum, time] = [[0, 0], 0];
    for (let i = 0; i <= to; i++) {
      const { at: p, on } = i ? at(each * i) : now;
      const last = i < to ? Math.exp((-each * (i + 1)) / T) : 0;
      const much = on * (Math.exp((-each * i) / T) - last);
      sum = sum.map((v, k) => v + much * p[k]);
      time += much;
    }
    return time > 1e-6 ? sum.map((v) => v / time) : falls.at;
  }
  function frame(t: number, dt: number, h: Hips, { low }: Resting) {
    const T = Math.sqrt(Math.max(0.3, mass.middle()[1]) / 9.81);
    const at = (s: number) => {
      const has = ground.weights(s);
      return pressed(
        (side) => {
          const foot = ground.stood(side, s);
          const [much, knee] = [has[side], down(side, s)];
          return { at: foot, yaw: foot[2], much, knee };
        },
        h,
        low,
      );
    };
    const now = at(t);
    const rest = average(now, (later) => at(t + later), T);
    if (!begun) falls.at = [...now.at];
    begun = true;
    const { at: x, goes: v } = falls;
    falls.on = now.on;
    if (now.on) {
      const off = x.map((x, k) => x + T * v[k] - rest[k]);
      const wish: Flat = [now.at[0] + 2.5 * off[0], now.at[1] + 2.5 * off[1]];
      const near = nearestOn(soles(t, h, low), wish);
      const past = wish.map((p, k) => p - near[k]);
      const much = Math.min(1, helped / (Math.hypot(...past) || 1));
      const from = near.map((p, k) => p + much * past[k]);
      const [c, d] = [Math.cosh(dt / T), Math.sinh(dt / T)];
      falls.from = from;
      falls.at = x.map((x, k) => from[k] + (x - from[k]) * c + v[k] * T * d);
      falls.goes = x.map((x, k) => ((x - from[k]) / T) * d + v[k] * c);
    } else falls.at = x.map((x, k) => x + v[k] * dt);
    const [own, , z] = ground.own([falls.at[0], 0, falls.at[1]]);
    const [soon] = ground.own([
      falls.at[0] + T * falls.goes[0],
      0,
      falls.at[1] + T * falls.goes[1],
    ]);
    return { at: [own, z], leads: soon - own };
  }
  return {
    ...{ frame, falls },
    rest: (c, h) =>
      pressed(
        (side) => {
          const { at, yaw } = ground.step(side, true);
          return { at: [at[0], at[2]], yaw, much: 1, knee: c[side] };
        },
        h,
        c.low,
      ).at,
    is(at, goes) {
      Object.assign(falls, { at: [...at], goes: [...goes] });
    },
    helped: (far) => void (helped = far),
  };
}
