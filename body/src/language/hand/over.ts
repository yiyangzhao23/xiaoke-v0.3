// One thing that a hand does, on top of another.
import type { Hand, Place } from "../../score/index.ts";
import { words } from "../book/index.ts";
import { placeOf } from "./places.ts";

const middle = ({ at, ...rest }: Place): Place => ({
  ...rest,
  at: [0, at[1], at[2]],
});

// What is written later covers what was written before; what it does not
// mention stays.
export function overHand(under: Hand | undefined, over: Hand): Hand {
  const hand = { ...under, ...over };
  const meets = hand.move?.meets || hand.fingers?.meets;
  if (!under && !meets) return over;
  // Hands that clap, or make one shape together, meet wherever they are.
  const together = words.at.get("hand");
  if (meets && together && hand.at?.on !== "hand")
    hand.at = {
      ...placeOf(together),
      by: hand.at && !hand.at.loose ? middle(hand.at) : undefined,
    };
  return hand;
}
