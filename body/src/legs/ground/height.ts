// How high she is: up and down in a jump, and lower for a moment when she catches
// herself with a wide step. When nothing carries her, her feet say (../feet/).
import { Settle, Steer } from "../../timing/index.ts";
import type { Feet } from "../feet/index.ts";

type Dips = { low: number; land: number; leave: number };
export type Height = {
  // How high the jumps have her at this moment, metres.
  frame: (t: number, dt: number) => number;
  // So much lower from the one time to the other, and how much that is at a time.
  dips: (by: Dips) => void;
  dipped: (t: number) => number;
};

type Turn = { t: number; y: number; v: number };
// The turning points of her jumps, from the times when nothing carries her: down
// into the knees, up, through the air with a real fall, and into the knees again.
function rises(flights: { up: number; down: number }[]): Turn[] {
  const heights: Turn[] = [];
  let before = -9;
  flights.forEach(({ up, down }, i) => {
    const v = (9 * (down - up)) / 2;
    const deep = 0.085 * Math.sqrt((v * v) / 18 / 0.13);
    if (up - before > 0.7) {
      const low = up - (2 * deep) / v;
      heights.push({ t: low - 0.24, y: 0, v: 0 }, { t: low, y: -deep, v: 0 });
    } else
      heights.push({
        ...{ t: (before + up) / 2, y: -0.27 * v * (up - before), v: 0 },
      });
    heights.push({ t: up, y: 0, v }, { t: down, y: 0, v: -v });
    before = down;
    if ((flights[i + 1]?.up ?? 1e9) - down > 0.7) {
      const low = down + (1.7 * deep) / v;
      heights.push({ t: low, y: -0.85 * deep, v: 0 });
      heights.push({ t: low + 0.3, y: 0, v: 0 });
    }
  });
  return heights;
}
// How high that is at a time.
function heightAt(heights: Turn[], t: number) {
  const i = heights.findIndex((j) => j.t > t);
  if (i < 1) return 0;
  const [a, b] = [heights[i - 1], heights[i]];
  const long = b.t - a.t;
  const u = (t - a.t) / long;
  return (
    a.y * (1 + 2 * u) * (1 - u) ** 2 +
    a.v * long * u * (1 - u) ** 2 +
    b.y * u * u * (3 - 2 * u) +
    b.v * long * u * u * (u - 1)
  );
}

// How high she is, as the plan of her feet has it.
export function createHeight(steps: Pick<Feet, "flights" | "version">): Height {
  let heights: Turn[] = [];
  let planned = -1; // the plan that the heights are from
  const height = new Settle(1, 14);
  // Down for a wide step, and up again when the other foot has come.
  const dip = new Steer([0]);
  let dips: Dips = { low: 0, land: 0, leave: 0 };
  return {
    frame(t, dt) {
      const changed = planned !== steps.version();
      planned = steps.version();
      if (changed) heights = rises(steps.flights(t));
      const at = heightAt(heights, t);
      const [y] = height.at(
        [at],
        [(heightAt(heights, t + 0.005) - at) / 0.005],
        changed,
        dt,
      );
      return y;
    },
    dips: (by) => void (dips = by),
    dipped: (t) =>
      t < dips.leave
        ? dip.to([dips.low], dips.land, t)[0]
        : dip.to([0], dips.leave + 0.5, t)[0],
  };
}
