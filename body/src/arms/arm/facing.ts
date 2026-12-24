// How a hand faces at the place it goes to: the way its fingers point and its palm
// looks, as the line, the finger shape or the place would like it. Where the places
// are: places.ts.
import {
  across,
  add,
  cross,
  dot,
  sub,
  times,
  turned,
  unit,
  type Vec,
} from "../../maths/index.ts";
import { other, type Hand, type Place, type Side } from "../../score/index.ts";
import type { Arms } from "./arm.ts";
import { touches, type Places } from "./places.ts";

// The two directions of a hand: along its fingers, and out of its palm.
export type Facing = [tips: Vec, palm: Vec];

// How the hands of these arms face.
export function createFacing(
  arm: Arms,
  { meeting, limb, aimed, shoulderOf, pointOf }: Places,
): (side: Side, hand: Hand) => Facing {
  function orientation(side: Side, hand: Hand): Facing {
    const s = side === "left" ? 1 : -1;
    const shape = hand.fingers;
    const place = hand.at;
    const shown = shape?.sign && !hand.palm;
    const own = (v?: Vec): Vec | undefined => v && [v[0] * s, v[1], v[2]];
    if (place?.on === "hand") return onHand(side, hand);
    if (place?.on === "bone") return onLimb(side, hand, place);
    const up: Vec = [0.12 * s, 1, 0.05];
    const viewer: Vec = [0, 0, 1];
    const tips = own(hand.tips) ??
      own(shape?.tips) ??
      (shown ? up : undefined) ??
      own(place?.tips) ?? [0, 1, 0];
    const palm = own(hand.palm) ??
      own(shape?.palm) ??
      (shown ? viewer : undefined) ??
      own(place?.palm) ?? [0, 0, 1];
    const long = unit(tips);
    const flat = unit(across(palm, long), [0, 0, 1]);
    // Several fingers that are held up to be seen stand beside each other for
    // the viewer: seen from the edge of the hand, two are one.
    const many = shape?.sign && shape.straight.filter((x) => x > 0.55).length;
    if (!many || many < 2 || Math.abs(long[2]) > 0.75) return [long, flat];
    const open01 = unit(across([0, 0, 1], long));
    const facing = dot(flat, open01);
    if (Math.abs(facing) > 0.85) return [long, flat];
    const edge = unit(across(flat, open01), cross(long, open01));
    return [
      long,
      add(times(open01, facing < -0.2 ? -0.85 : 0.85), times(edge, 0.527)),
    ];
  }

  // A hand that touches the other one faces it, whatever a line may say that
  // cannot be: its palm looks at what it touches.
  function onHand(side: Side, hand: Hand): Facing {
    const s = side === "left" ? 1 : -1;
    const own = (v: Vec | undefined, k = s): Vec | undefined =>
      v && [v[0] * k, v[1], v[2]];
    const that = arm[other[side]];
    let away: Vec; // out of what is touched
    let long: Vec;
    if (meeting()) {
      const mine = own(hand.palm);
      const theirs = own(that.hand.palm, -s);
      away =
        mine && (!theirs || dot(mine, theirs) < -0.3)
          ? times(mine, -1)
          : theirs && !mine
            ? theirs
            : [s, 0, 0];
      // Ends that meet frame what is between the hands, for the viewer to see.
      long = touches(hand) === "tip" ? [-s, 1, 0] : [0, 1, 0.3];
    } else {
      const out = turned(aimed(other[side]).hand, [0, -1, 0]);
      away = hand.at?.part === "back" ? times(out, -1) : out;
      if (hand.at?.part === "wrist") away = [0.3 * s, 0.6, 0.7];
      long = [-s, 0.6, 0.3];
    }
    const tips = unit(own(hand.tips) ?? long);
    return [tips, unit(across(times(away, -1), tips), [-s, 0, 0])];
  }
  // On a limb or a thing it lies flat, the way the arm comes.
  function onLimb(side: Side, hand: Hand, place: Place): Facing {
    const s = side === "left" ? 1 : -1;
    const own = (v?: Vec): Vec | undefined => v && [v[0] * s, v[1], v[2]];
    const [x, y, z] = place.at;
    const away = turned(limb(place).q, unit([x, 0.4 * y, z], [0, 0.4, 1]));
    const come = sub(pointOf(side, place, place.at), shoulderOf(side));
    const tips = unit(own(hand.tips) ?? come);
    const palm = own(hand.palm) ?? times(away, -1);
    return [tips, unit(across(palm, tips), [-s, 0, 0])];
  }

  return orientation;
}
