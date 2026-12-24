// How all of her is to speed up, so that she goes on as she means and comes back to
// where she means to be. What each part does besides is in parts.ts.
import { sub, times, type Vec } from "../../maths/index.ts";
import { type Aim, heavy } from "../body/index.ts";
import type { Now } from "./now.ts";

const calm = 4; // how fast she comes back to where she means to be, per second
export const upright = 14; // how fast up again, and her trunk upright

// How something is to speed up to come back: so far off, so much too fast, and how
// quickly it is to be there, per second.
export const comes = (off: number, late: number, quick: number): number =>
  -quick * quick * off - 2 * quick * late;

export type Course = {
  readonly goes: Vec; // how all of her speeds up, with what her weight takes
  readonly home: readonly number[]; // and how much of it is to come back
};

// For one frame, from how she really is.
export function courseOf(
  { is }: Now,
  aim: Aim,
  was: Aim,
  seconds: number,
): Course {
  const home = [0, 1, 2].map((k) =>
    comes(
      is.at[k] - was.whole[k],
      is.goes[k] - aim.goes[k],
      k === 1 ? upright : calm,
    ),
  );
  const rush = [...times(sub(aim.goes, was.goes), 1 / seconds)];
  if (aim.law) [rush[0], rush[2]] = aim.law.rush;
  // She never pulls at the floor, and what she lets fall does not fall faster.
  const rises = Math.max(-0.6 * heavy, rush[1] + home[1]) + heavy;
  const flies = rush[1] < -0.9 * heavy;
  return {
    goes: [
      rush[0] + home[0],
      flies ? rush[1] + heavy : rises,
      rush[2] + home[2],
    ],
    home,
  };
}
