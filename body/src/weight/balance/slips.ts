// Whether her weight went too far: then no foot helps any more, and she falls
// (fall.ts). There is no third way between standing and lying.
import { type Body, type Clock, type Meant, heavy } from "../body/index.ts";
import type { Floor } from "../forces/index.ts";
import type { Balance } from "./balance.ts";

export type Slips = {
  lost(seconds: number): boolean; // once a frame, while she stands
};

// Watches how much of her is still carried.
export function createSlips(
  { spots, weight }: Body,
  its: { clock: Clock; meant: Meant; floor: Floor; balance: Balance },
): Slips {
  const { clock, balance } = its;
  const { bears } = its.floor;
  const { lies } = its.meant;
  let borne = 1; // how much of her the floor bears, of late, 0 to 1
  return {
    // She can catch herself only with what carries her: what the floor bears on what
    // she means to stand on. If that is next to nothing while she is still at it,
    // she has fallen.
    lost(seconds) {
      const now = spots.reduce(
        (sum, { part }, j) => sum + bears[j] * lies[part],
        0,
      );
      const much = Math.min(1, now / (weight * heavy));
      borne += (much - borne) * (1 - Math.exp(-seconds / 0.3));
      if (borne > 0.2 || clock.time - balance.caught > 0.3) return false;
      borne = 1;
      return true;
    },
  };
}
