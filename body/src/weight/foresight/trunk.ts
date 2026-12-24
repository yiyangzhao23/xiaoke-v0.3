// Her trunk, as it turns about her hips with all that hangs on it, while the middle
// of her stays where it is: what moment it takes to turn it so fast, how fast so
// much of a moment turns it, and what it takes to have it upright again.
import {
  back,
  cross,
  dot,
  mul,
  sub,
  unspin,
  vec,
  zero,
  type Vec,
} from "../../maths/index.ts";
import { type Aim, type Body, legged } from "../body/index.ts";
import { comes, upright } from "./course.ts";
import type { Now } from "./now.ts";

export type Trunk = {
  // How far every part goes along: what it has as an arm when her trunk turns.
  readonly along: readonly Vec[];
  takes(speeding: Vec): Vec; // the moment for turning so
  tilts(moment: Vec): Vec; // how a moment turns it
};
export function trunkOf(
  { names, parts, mean, n }: Body,
  { is, at, arms }: Now,
): Trunk {
  const hangs = names.map((name, i) =>
    legged(name) ? zero : sub(arms[i], sub(at[0], is.at)),
  );
  const evens = mean(hangs);
  const along = hangs.map((arm) => sub(arm, evens));
  const m: number[] = Array(9).fill(0);
  for (let i = 0; i < n; i++) {
    const [arm, far] = [arms[i], along[i]];
    const { mass, across } = parts[i];
    const same = mass * dot(arm, far) + (legged(names[i]) ? 0 : across);
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 3; b++)
        m[3 * a + b] += (a === b ? same : 0) - mass * far[a] * arm[b];
  }
  return {
    along,
    takes: (v) => vec((r) => dot([m[3 * r], m[3 * r + 1], m[3 * r + 2]], v)),
    tilts: (v) => solved(m, v),
  };
}

// How her trunk is to speed up in its turning, to be as she means it again.
export function rights({ tree }: Body, aim: Aim, was: Aim): Vec {
  const tips = unspin(mul(tree.turnOf(0), back(was.turn[0])));
  const spins = sub(tree.spinOf(0), aim.spin[0]);
  return vec((k) => comes(tips[k], spins[k], upright));
}

// What has to be turned by the matrix m to give v.
function solved(m: readonly number[], v: Vec): Vec {
  const [a, b, c] = [0, 1, 2].map((k): Vec => [m[k], m[k + 3], m[k + 6]]);
  const all = dot(a, cross(b, c));
  if (Math.abs(all) < 1e-9) return zero;
  return [
    dot(v, cross(b, c)) / all,
    dot(a, cross(v, c)) / all,
    dot(a, cross(b, v)) / all,
  ];
}
