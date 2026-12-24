// Where a thing is against the hand that has it: it hangs on that hand by its grip
// (../../../data/belongings.json), and goes wherever the hand goes.
import {
  add,
  back,
  between,
  carry,
  sub,
  turned,
  type Quat,
  type Vec,
} from "../../maths/index.ts";
import type { Hand, Side } from "../../score/index.ts";
import type { Grip } from "../../room/index.ts";
import { belonging } from "../../items/index.ts";
import type { Parts } from "../hand/index.ts";

export type At = { at: Vec; turn: Quat }; // the middle of a thing's foot, and its axes

// The grip of what a hand has, for that hand. The board has another way (board.ts).
export function gripOf(
  side: Side,
  thing: string | undefined,
): Grip | undefined {
  const g = thing && thing !== "board" ? belonging(thing).hold?.[0] : undefined;
  if (!g || side === "right") return g;
  const own = ([x, y, z]: Vec): Vec => [-x, y, z];
  return { ...g, at: own(g.at), palm: own(g.palm), tips: own(g.tips) };
}

// Where a thing of that thickness is, from the wrist of the hand that has it.
export function inHand(
  { partOf, fingerEnd }: Parts,
  side: Side,
  g: Grip,
  thick: number,
): At {
  const s = side === "left" ? 1 : -1;
  const turn = back(carry([s, 0, 0], [0, -1, 0], g.tips, g.palm));
  const hand: Hand = { fingers: g.fingers };
  const point =
    g.fingers.pinch > 0.5
      ? between(
          fingerEnd(side, "Thumb", hand),
          fingerEnd(side, "Index", hand),
          0.5,
        )
      : add(partOf(side, "palm", hand), [0, -thick / 2, 0]);
  return { at: sub(point, turned(turn, g.at)), turn };
}
