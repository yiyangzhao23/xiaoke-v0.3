// Which hand does what a line says, when the one it names cannot: no hand reaches
// the arm it is on, and to draw she needs both.
import { other, sides, type Score } from "../../score/index.ts";
import { mirrored } from "../../language/index.ts";
import { onArm } from "../../arms/index.ts";
import type { Asks, Parts } from "../her/index.ts";

// Gives the score as her hands can do it, for the line of that number.
export function createWhichHand(
  { hands }: Parts,
  asks: Asks,
): (score: Score, id: number) => Score {
  // While her left hand has the board to draw on, the right one does what one hand is
  // to do. To draw she needs both.
  function forTheOther(score: Score, id: number): Score {
    const drawing = hands.holding.draws() && asks.drawings.last?.id !== id;
    if (score.draw) return { ...score, left: undefined, right: undefined };
    if (!drawing || !score.left || score.right) return score;
    return { ...score, ...mirrored({ left: score.left }), left: undefined };
  }
  // No hand reaches the arm it is on: the other one does it.
  function crossed(score: Score, id: number): Score {
    const side = sides.find((side) => {
      const bone = score[side]?.at?.bone ?? "";
      return onArm(bone) && bone.startsWith(side);
    });
    const hand = side && score[side];
    if (!hand) return score;
    if (!score[other[side]])
      return { ...score, [side]: undefined, [other[side]]: hand };
    // The other one is busy: the hand does the rest of it where it is.
    asks.report({
      ...{ id, what: "cannot" },
      why: `her ${side} hand does not reach its own arm`,
    });
    const { at: _, ...rest } = hand;
    return { ...score, [side]: Object.keys(rest).length ? rest : undefined };
  }
  return (score, id) => forTheOther(crossed(score, id), id);
}
