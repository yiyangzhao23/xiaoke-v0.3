// The point that a hand is to touch or to be at, at this moment: the place itself, the
// movement there and the small unrest of a hand that is held up.
import {
  add,
  between,
  drift,
  mix,
  sub,
  times,
  turned,
  unit,
  type Quat,
  type Vec,
} from "../../maths/index.ts";
import type { Place, Side } from "../../score/index.ts";
import { beat } from "../../timing/index.ts";
import type { Hers } from "./goal.ts";

export const onHead = ({ on }: Place): boolean =>
  !/^(chest|hips|arm|hand|bone|floor|page)$/.test(on);

type How = {
  shoulder: Vec;
  asked: Quat; // how the hand is turned
  part: Vec; // the part of it that is to be there, from the wrist
  palm: Vec;
  pen?: Vec; // where the pen in it belongs
};
export type Point = (side: Side, t: number, place: Place, how: How) => Vec;

// The points for her hands.
export function createPoint(hers: Omit<Hers, "parts" | "moment">): Point {
  const { her, life, framing, arm, places, holding } = hers;
  const { figure, W, upper, fore, middle, eyes, seat } = her;

  // The place itself. In the open air a small movement stays closer.
  function placed(side: Side, place: Place, how: How): Vec {
    const { hand, feel, nearer } = arm[side];
    const s = side === "left" ? 1 : -1;
    if (how.pen) return how.pen;
    if (place.on === "hand") return places.touched(side, place);
    const at = hand.fingers?.sign && place.sign ? place.sign : place.at;
    if (place.on === "arm") {
      const to = times(at, Math.min(1, mix(0.5, 1, feel.size)));
      // A little further than it reaches, so that a straight arm is straight.
      return add(
        how.shoulder,
        add(
          times([to[0] * s, to[1], to[2]], 1.2 * (upper + fore)),
          turned(how.asked, how.part),
        ),
      );
    }
    if (!place.free) return places.pointOf(side, place, at);
    const to = between([0.75, -0.55, 0.85], at, mix(0.45, 1, feel.size));
    return places.pointOf(side, place, [to[0], to[1], to[2] * nearer]);
  }
  // What is held up to be seen stays above what covers her.
  function lowest(side: Side, t: number) {
    const { cue, hand } = arm[side];
    const lowest = holding.has(cue)
      ? holding.shown()
        ? holding.lowest
        : -Infinity
      : hand.fingers?.sign
        ? 0.3 * figure.reach
        : -Infinity;
    return framing.lowest(t) + lowest;
  }

  return (side, t, place, how) => {
    const { hand, feel, begun, travel, vary } = arm[side];
    const s = side === "left" ? 1 : -1;
    const onHand = place.on === "hand";
    let point = placed(side, place, how);
    if (place.off)
      point = add(
        point,
        times([place.off[0] * (onHand ? 1 : s), place.off[1], place.off[2]], W),
      );
    const shownFrom = lowest(side, t);
    if (point[1] < shownFrom) point = [point[0], shownFrom, point[2]];
    // Towards the place, for tapping it.
    const heart = onHead(place)
      ? seat("head", eyes)
      : seat("upperChest", middle);
    const inwards: Vec = onHand
      ? how.palm
      : place.on === "floor"
        ? [0, -1, 0]
        : onHead(place) || !place.free
          ? unit(sub([heart[0], point[1], heart[2]], point))
          : turned(how.asked, [0, -1, 0]);
    const since = t - begun - travel * 0.72 - (s > 0 ? 0.025 : 0);
    const { move } = hand;
    const go = (name: string) =>
      move ? beat(move, name, since, feel, vary) * mix(1, feel.size, 0.9) : 0;
    const drifting = place.free ? 0.022 : 0.006;
    point = add(point, [
      (go("x") + drifting * drift(21 + s, life.clock * 0.6)) * W * s,
      (go("y") + drifting * drift(24 + s, life.clock * 0.5)) * W,
      (go("z") + drifting * drift(27 + s, life.clock * 0.55)) * W,
    ]);
    return add(point, times(inwards, go("in") * W));
  };
}
