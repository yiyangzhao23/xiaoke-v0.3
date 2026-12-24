// The steps of a walk and of a turn: her feet go after the way she goes, one after
// the other, each to where it belongs when it has landed.
import { degree } from "../../maths/index.ts";
import { other, type Side } from "../../score/index.ts";
import {
  apart,
  sides,
  swing,
  type Plan,
  type Spot,
  type Ways,
} from "./plan.ts";

export type Follow = {
  // Plans all steps from now on, until she stands where she goes to.
  follow: (t: number) => void;
  pace: (each: number) => void; // how many seconds a step takes
};
// Steps after the way she goes, written into the plan.
export function createFollow(ways: Ways, plan: Plan): Follow {
  const { stride, long, then, goal, spot, far, low } = ways;
  const { feet, last, inAir, drop } = plan;
  let pace = 0.28;

  // Where a foot belongs that lands for where she will be then.
  function landing(side: Side, at: number) {
    const [ahead, end] = [then(at), goal()];
    return spot(side, far(ahead, end) < 0.15 ? end : ahead);
  }
  // She does not cross her legs when she goes to a side: it lands beside the other
  // foot at the most.
  function beside(side: Side, to: Spot): Spot {
    const by = last(other[side]).to;
    const yaw = then(last(side).land)[2] * degree;
    const [c, d] = [Math.cos(yaw), Math.sin(yaw)];
    const s = side === "left" ? 1 : -1;
    const home = [spot("left", [0, 0, 0])[0], spot("right", [0, 0, 0])[0]];
    const out = s * ((to[0] - by[0]) * c - (to[1] - by[1]) * d);
    const short = Math.max(0, 0.6 * (home[0] - home[1]) - out) * s;
    return [to[0] + short * c, to[1] - short * d, to[2]];
  }
  // Whichever foot is in the air goes on to where it belongs by now.
  function redirect(t: number) {
    for (const side of sides) {
      const k = inAir(t, side);
      // She may have thought of somewhere else to go meanwhile.
      if (!k || k.falls || k.land - t < 0.1 * pace) continue;
      k.to = landing(side, k.leave + 1.4 * pace);
      Object.assign(k, { up: 0, carries: true });
      // So far that there is no time for it: the step begins again from there.
      const needs = apart(k.to, feet[side].at) / 2.4;
      if (k.land - t < needs)
        feet[side].keys.splice(-1, 1, { ...k, leave: t, land: t + needs });
    }
  }
  // The foot on the side she goes to is the first. On her knees it is the
  // one that swings out behind.
  function outer(at: number, next: number): Side {
    const [now, ahead] = [then(at), then(next)];
    const yaw = now[2] * degree;
    const side0 =
      (Math.cos(yaw) * (ahead[0] - now[0]) -
        Math.sin(yaw) * (ahead[1] - now[1])) /
        stride +
      (ahead[2] - now[2]) / 60;
    return (low() > 0.5 ? -side0 : side0) < -0.02 ? "right" : "left";
  }
  function follow(t: number) {
    drop(t);
    redirect(t);
    let at = Math.max(t, ...sides.map((s) => last(s).land + 0.12 * pace));
    let before: Side | undefined;
    for (let i = 0; i < 400; i++) {
      // Where she will be while the next foot stands.
      const next = at + 1.4 * pace;
      const miss = (side: Side) =>
        last(side).up || !last(side).carries
          ? 9
          : far(last(side).to, landing(side, next));
      const [l, r] = [miss("left"), miss("right")];
      // So wide that no step gets there, or back: both slide, with her in the
      // middle.
      const [end, feetAt] = [
        sides.map((s) => landing(s, next)),
        sides.map((s) => last(s).to),
      ];
      const moved = Math.max(...end.map((e, i) => apart(e, feetAt[i])));
      const split = Math.max(
        apart(end[0], end[1]),
        apart(feetAt[0], feetAt[1]),
      );
      if (split > 2.2 * stride && moved > 0.02 && l < 9 && r < 9) {
        const land = at + Math.max(0.5, moved / 0.45);
        sides.forEach((s, i) =>
          feet[s].keys.push({
            ...{ leave: at, land, to: end[i], up: 0, arc: 0 },
            ...{ carries: true, slides: true },
          }),
        );
        at = land + 0.12 * pace;
        continue;
      }
      if (Math.max(l, r) <= 0.05) {
        if (far(then(at), goal()) < 0.01) return;
        at += 0.03;
        continue;
      }
      // One after the other, while both have somewhere to go.
      const side: Side =
        before && miss(other[before]) > 0.05
          ? other[before]
          : Math.abs(l - r) > 0.08
            ? l > r
              ? "left"
              : "right"
            : outer(at, next);
      before = side;
      const to = beside(side, landing(side, next));
      const lasts = swing(last(side).to, to, 0.86 * pace);
      const wide = Math.min(1, far(last(side).to, to));
      feet[side].keys.push({
        ...{ leave: at, land: at + lasts, to, up: 0, carries: true },
        arc: (0.03 + 0.05 * wide) * long,
      });
      at += lasts + 0.12 * pace;
    }
  }
  return { follow, pace: (each) => void (pace = each) };
}
