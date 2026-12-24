// She wears a skirt: as far as her legs come up before her, her knees are together and
// both turned a little to one side, whatever her feet do. Each goes round the line
// from its hip to its foot, and no further inwards than a knee can.
import {
  add,
  clamp,
  cross,
  dot,
  ease,
  size,
  sub,
  times,
  turned,
  unit,
  type Vec,
} from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";
import type { Shape } from "../../figure/index.ts";
import { sides } from "../rests/index.ts";

export type Knee = {
  readonly hip: Vec;
  readonly foot: Vec;
  knee: Vec;
  to: Vec; // the way her knee points, from her hip
  readonly free: number; // how far it is not the floor that says where the knee is
};
// Brings her knees together. Tilt is the side they are turned to: 1 is her right.
export function together(
  { body, W, thigh, shin }: Shape,
  each: Record<Side, Knee>,
  tilt: number,
): void {
  const long = thigh + shin;
  const gap = 0.56 * W; // from the middle of one knee to the other
  const across = turned(body.hips.q, [1, 0, 0]);
  const down = turned(body.hips.q, [0, -1, 0]);
  const at = (p: Vec) => dot(sub(p, body.hips.p), across);
  const up = (side: Side) => {
    const { hip, knee, free } = each[side];
    return free * ease((0.92 - dot(unit(sub(knee, hip)), down)) / 0.3);
  };
  // Feet that are far apart leave nothing to close.
  const wide = at(each.left.foot) - at(each.right.foot);
  const can = 1 - ease((wide / long - 0.5) / 0.5);
  const ups = { left: can * up("left"), right: can * up("right") };
  const both = Math.min(ups.left, ups.right);
  const mid =
    (at(each.left.knee) + at(each.right.knee)) / 2 - 0.09 * tilt * long * both;
  for (const side of sides) {
    if (!ups[side]) continue;
    const leg = each[side];
    const s = side === "left" ? 1 : -1;
    const axis = unit(sub(leg.foot, leg.hip));
    const along = dot(sub(leg.knee, leg.hip), axis);
    const c = add(leg.hip, times(axis, along));
    const r = size(sub(leg.knee, c));
    const to = sub(leg.to, leg.hip);
    const out = unit(sub(to, times(axis, dot(to, axis))));
    const beside = cross(out, axis);
    const wants = mid + (s * gap) / 2 - at(leg.knee);
    const far = clamp(wants / Math.max(r, 0.14 * long), -0.8, 0.8);
    const angle = ups[side] * Math.asin(far);
    const now = add(
      times(out, Math.cos(angle)),
      times(beside, Math.sin(angle)),
    );
    leg.knee = add(c, times(now, r));
    leg.to = add(leg.hip, times(now, 2));
  }
}
