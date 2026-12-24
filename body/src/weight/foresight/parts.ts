// How every part speeds up against the middle of her, and how it turns. A leg in the
// air goes to where its foot is to be, also when her hips are not where she means.
import {
  add,
  back,
  cross,
  mul,
  sub,
  times,
  turned,
  unspin,
  vec,
  type Vec,
} from "../../maths/index.ts";
import { type Aim, type Body, eases } from "../body/index.ts";
import type { Leg } from "../legs/index.ts";
import { type Course, comes } from "./course.ts";
import type { Now } from "./now.ts";

/** Of every part. Turns is how its swing about its middle grows. */
export type Speeding = { readonly own: Vec[]; readonly turns: Vec[] };

export function speedingOf(
  { names, parts, tree }: Body,
  { is, middle, arms }: Now,
  aim: Aim,
  was: Aim,
  seconds: number,
  by: {
    readonly tone: Float64Array;
    readonly legs: readonly Leg[];
    readonly home: Course["home"];
  },
): Speeding {
  const { tone, home } = by;
  const own = names.map((_, i) =>
    times(sub(aim.moves[i], was.moves[i]), tone[i] / seconds),
  );
  const turns = names.map((_, i) =>
    times(sub(aim.swing[i], was.swing[i]), tone[i] / seconds),
  );
  for (const { upper, lower, foot, stands, kneels, free } of by.legs) {
    const air = (1 - stands) * (1 - kneels);
    [upper, lower, foot].forEach((i, j) => {
      const to = add(free.at[j], turned(free.turn[j], parts[i].middle));
      const far = sub(add(arms[i], is.at), to);
      const speed = add(tree.speedOf(i), cross(tree.spinOf(i), middle[i]));
      const late = sub(speed, add(aim.moves[i], aim.goes));
      const off = unspin(mul(tree.turnOf(i), back(free.turn[j])));
      const spins = sub(tree.spinOf(i), aim.spin[i]);
      const quick = Math.min(24, 0.4 / seconds);
      const more = vec((k) => comes(far[k], late[k], quick) - home[k]);
      const rounds = vec((k) => comes(off[k], spins[k], quick));
      own[i] = add(own[i], times(eases(more, 40), air));
      turns[i] = add(
        turns[i],
        times(eases(rounds, 150), air * parts[i].across),
      );
    });
  }
  return { own, turns };
}
