// The line at her waist: a helping pull to where she means her hips to be. How much
// it may pull is set from outside (help.ts); as she falls there is none.
import {
  back,
  mul,
  size,
  sub,
  times,
  unspin,
  vec,
  zero,
  type Vec,
} from "../../maths/index.ts";
import { type Aim, type Body, heavy, spinBy, within } from "../body/index.ts";

/** A pull in newtons, and a turning one in newton metres. */
export type Line = { force: number; moment: number };

export type Waist = {
  readonly most: Line; // how much it may pull
  // What it has to give, as she foresees it.
  helps: { readonly force: Vec; readonly moment: Vec };
  reaches(): number; // so far past her feet it can hold her, metres
  follows(aim: Aim, was: Aim, seconds: number): void; // once a frame
  // In every small step: at t between the frame before, 0, and this one, 1.
  act(aim: Aim, was: Aim, t: number, h: number): void;
  spare(h: number): void;
};

export function createWaist({ tree, weight }: Body): Waist {
  const most: Line = { force: 1.5 * weight * heavy, moment: 300 };
  const is: Line = { force: 1, moment: 1 }; // how much of its pull it can give
  const [lineStiff, lineDamp] = [weight * 900, weight * 60];
  const [wringStiff, wringDamp] = [6 * 900, 6 * 60];
  let rate = { move: zero, spin: zero }; // how fast her hips are to go
  let held = { f: zero, m: zero }; // what it gave last

  const waist: Waist = {
    most,
    helps: { force: zero, moment: zero },
    reaches: () => (most.force * tree.whole().at[1]) / (weight * heavy),
    follows(aim, was, seconds) {
      rate = {
        move: times(sub(aim.at[0], was.at[0]), 1 / seconds),
        spin: times(unspin(mul(aim.turn[0], back(was.turn[0]))), 1 / seconds),
      };
    },
    act(aim, was, t, h) {
      const { helps } = waist;
      const at = tree.placeOf(0);
      const v = vec((k) => {
        const to = was.at[0][k] + (aim.at[0][k] - was.at[0][k]) * t;
        const speed = tree.speed[k];
        return (
          helps.force[k] -
          lineStiff * (at[k] - to + h * speed) -
          lineDamp * (speed - rate.move[k])
        );
      });
      const f = times(v, is.force);
      tree.pull(0, 0, 0, 0, ...f, is.force * h * (h * lineStiff + lineDamp));
      const to = mul(aim.turn[0], back(was.turn[0]));
      const half = unspin(to);
      const end = mul(spinBy(times(half, t)), was.turn[0]);
      const e = unspin(mul(tree.turnOf(0), back(end)));
      const m = vec((k) => {
        const spin = tree.spin[k];
        return (
          is.moment *
          (helps.moment[k] -
            wringStiff * (e[k] + h * spin) -
            wringDamp * (spin - rate.spin[k]))
        );
      });
      tree.wring(0, ...m, is.moment * h * (h * wringStiff + wringDamp));
      held = { f, m };
    },
    // It gives no more than it may. How much that is of itself is known when the
    // step is worked out, and holds for the next one.
    spare(h) {
      const { rush } = tree;
      const less = (v: Vec, from: number, give: number) =>
        size(vec((k) => v[k] - give * rush[from + k]));
      const f = less(held.f, 3, is.force * h * (h * lineStiff + lineDamp));
      const m = less(held.m, 0, is.moment * h * (h * wringStiff + wringDamp));
      is.force = within(most.force, f / is.force);
      is.moment = within(most.moment, m / is.moment);
    },
  };
  return waist;
}
