// How far from its shoulder a wrist gets: it comes to the end of its reach gently, and
// so does an elbow that folds.
import { degree } from "../../maths/index.ts";
import type { Shape } from "../../figure/index.ts";

export type Stretch = {
  most: number; // the arm as good as straight, in metres
  folded: number; // the elbow as far folded as it goes
  // How far a wrist gets that would like to be that far.
  reachable: (far: number) => number;
  // And the other way round: how far it would like to be that is so far.
  wished: (far: number) => number;
};
// How far arms of her measures reach.
export function createStretch({ upper, fore }: Shape): Stretch {
  const most = (upper + fore) * 0.9985;
  const least = 0.31 * (upper + fore);
  const soft = 0.09 * (upper + fore);
  return {
    most,
    folded: Math.sqrt(
      upper ** 2 + fore ** 2 - 2 * upper * fore * Math.cos(38 * degree),
    ),
    reachable: (far) =>
      far > most - soft
        ? most - soft * Math.exp(-(far - (most - soft)) / soft)
        : far < least + soft
          ? least + soft * Math.exp((far - (least + soft)) / soft)
          : far,
    wished: (far) =>
      far > most - soft
        ? most - soft - soft * Math.log(Math.max(0.05, (most - far) / soft))
        : far < least + soft
          ? least + soft + soft * Math.log(Math.max(0.05, (far - least) / soft))
          : far,
  };
}
// How much a hand is drawn in on a wide way: it goes half as straight as it
// could. U is how much of the way is done.
export const drawnIn = (wide: number, u: number): number =>
  1 -
  0.6 * (1 - Math.cos(Math.min(2.4, wide) / 2)) * Math.sin(Math.PI * u) ** 2;
