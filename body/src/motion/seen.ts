// What has to be seen of her: her head, what her hands do, and signs that are small.
// The picture that shows it is made by view.
import type { Vec } from "../maths/index.ts";
import { sides } from "../score/index.ts";
import { touches } from "../arms/index.ts";
import type { Seen } from "../view/index.ts";
import type { Parts } from "./her/index.ts";

export type Sight = {
  // What counts of her in this frame. A jump, so high, is over before a picture
  // could follow it.
  counts: (height: number) => Seen;
  // Whether she shows something small, which is to be seen from near enough to be
  // made out. Not on a beat: a dance is seen whole.
  small: () => boolean;
};

// What is to be seen of one body.
export function createSight({ her, ground, face, hands }: Parts): Sight {
  const { figure, W, eyes, seat } = her;
  const { arm, holding } = hands;
  const { outside } = ground;
  return {
    counts(height) {
      const [x, z] = ground.stands();
      const at = seat("head", eyes)[1] - Math.max(0, height) - eyes[1];
      const [hat, chin] = [at + 1.05 * figure.crown, at + figure.chin[1]];
      const all = { above: 0, below: 0 };
      const points = [{ at: [x, 0, z] as Vec, half: 1.9 * W }];
      const count = ([px, py, pz]: Vec, half: number) => {
        const y = py - Math.max(0, height);
        all.above = Math.max(all.above, y + half - hat);
        all.below = Math.max(all.below, chin - (y - half));
        points.push({ at: outside([px, py, pz]), half: 0.06 });
      };
      // A hand counts where it is going.
      for (const { cue, goal } of [arm.left, arm.right])
        if (cue && goal) count(goal.wrist, 0.9 * figure.reach);
      const board = holding.board();
      if (board) count(board.middle, board.half);
      const hands = {
        left: outside(arm.left.at),
        right: outside(arm.right.at),
      };
      return { spot: [x, z], head: [hat, chin], ...all, points, hands };
    },
    small: () =>
      face.signs() ||
      sides.some((side) => {
        const { cue, hand } = arm[side];
        if (!cue || cue.travel) return false;
        return (
          !!hand.fingers?.sign || (hands.meeting() && touches(hand) === "tip")
        );
      }),
  };
}
