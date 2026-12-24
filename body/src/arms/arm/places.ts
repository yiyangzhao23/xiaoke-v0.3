// Where the places are that a hand can go to, on her as she is now. How a hand faces
// there: facing.ts.
import {
  add,
  between,
  slerp,
  still,
  times,
  turned,
  type Quat,
  type Vec,
} from "../../maths/index.ts";
import {
  other,
  type Hand,
  type Place,
  type Side,
  type Touch,
} from "../../score/index.ts";
import type { At, Shape } from "../../figure/index.ts";
import type { Parts } from "../hand/index.ts";
import type { Arms } from "./arm.ts";

// Whether that bone is one of an arm, from the elbow down.
export const onArm = (bone = ""): boolean =>
  /^(left|right)(LowerArm|Hand)/.test(bone);
// Whether that hand is at the other one, or at the arm of it.
export const touchesOther = (side: Side, at?: Place): boolean =>
  at?.on === "hand" ||
  (at?.on === "bone" && onArm(at.bone) && !at.bone?.startsWith(side));
// The part of a hand that touches, if any does.
export const touches = (hand: Hand): Touch | undefined =>
  hand.touch ??
  (hand.at?.on === "hand"
    ? (hand.fingers?.touch ?? "palm")
    : hand.at?.free
      ? undefined
      : (hand.at?.touch ?? hand.fingers?.touch));

export type Places = {
  // At which moment she is asked about, and whether an arm is planned.
  at: (t: number, planning: boolean) => void;
  // Whether both hands are where the other one is: they meet.
  meeting: () => boolean;
  // A bone of hers as it is, or while an arm is planned that goes there, as it will
  // be; and the same for the hand of an arm.
  limb: (place: Place) => At;
  aimed: (side: Side) => { wrist: Vec; hand: Quat };
  shoulderOf: (side: Side) => Vec;
  // A place on her as it is now, for one of her hands: so far from its middle.
  pointOf: (side: Side, place: Place, from: Vec) => Vec;
  // The point of the other hand that this one touches.
  touched: (side: Side, place: Place) => Vec;
};

// The places for the hands of these arms, on her as she is now.
export function createPlaces(
  her: Shape,
  arm: Arms,
  { partOf }: Pick<Parts, "partOf">,
): Places {
  const { figure, J, W, H, middle, eyes, upper, fore, body, seat, inside } =
    her;
  let now = 0;
  // An arm is planned for where the other one will be. On the way each goes to
  // where the other one is, the more the further it has come.
  let planned = false;
  const shoulderOf = (side: Side): Vec =>
    body.upperChest
      ? seat("upperChest", J[side + "UpperArm"])
      : J[side + "UpperArm"];
  const meeting = () =>
    arm.left.hand.at?.on === "hand" && arm.right.hand.at?.on === "hand";

  function limb({ bone = "" }: Place): At {
    const is = body[bone] ?? { p: J[bone], q: still };
    const side = bone.startsWith("left") ? "left" : "right";
    const goal = onArm(bone) && arm[side].goal;
    if (!goal) return is;
    const with01 = planned ? 0 : arm[side].path.arrived(now);
    const [p, q] = /Hand/.test(bone)
      ? [goal.wrist, goal.hand]
      : [goal.elbow, goal.fore];
    return { p: between(p, is.p, with01), q: slerp(q, is.q, with01) };
  }
  const aimed = (side: Side) => {
    const a = arm[side];
    const { wrist } = a.was[0];
    if (!a.goal) return { wrist, hand: a.palm };
    // The other one goes to where this one will be, and then stays with it.
    const with01 = planned ? 0 : arm[other[side]].path.arrived(now);
    return {
      wrist: between(a.goal.wrist, wrist, with01),
      hand: slerp(a.goal.hand, a.palm, with01),
    };
  };

  function pointOf(side: Side, place: Place, [x, y, z]: Vec): Vec {
    if (place.on === "bone") {
      const { p, q } = limb(place);
      return add(p, turned(q, times([x, y, z], place.metres ? 1 : W)));
    }
    const out: Vec = [side === "left" ? x : -x, y, z];
    if (place.on === "floor") {
      const [x, , z] = add(shoulderOf(side), times(out, W));
      return [x, 0.06 * W, z];
    }
    if (place.on === "hips" || place.on === "chest")
      return seat(
        place.on === "hips" ? "hips" : "upperChest",
        add(middle, times(out, W)),
      );
    return seat("head", add(onHeadFrom(place), times(out, H)));
  }
  // Two hands that touch each other meet in front of her, or where one of them says.
  function touched(side: Side, place: Place): Vec {
    const that = arm[other[side]];
    if (!meeting()) {
      const { wrist, hand } = aimed(other[side]);
      return add(
        wrist,
        turned(hand, partOf(other[side], place.part, that.hand)),
      );
    }
    const by = arm.left.hand.at?.by ?? arm.right.hand.at?.by;
    const [x, y, z] = by?.at ?? [0, -0.4, 1.15];
    if (!by || !/^(head|crown|mouth|chin|arm)$/.test(by.on)) {
      const p = seat(
        by?.on === "hips" ? "hips" : "upperChest",
        add(middle, times([x, y, Math.max(z, 1)], W)),
      );
      // In front of her clothes there is room for both.
      return add(p, inside(p, 0.75 * figure.reach));
    }
    if (by.on === "arm")
      return seat(
        "upperChest",
        add(middle, times([x, y, z], 0.8 * (upper + fore))),
      );
    return seat(
      "head",
      add(onHeadFrom(by), times([x, y, Math.max(z, 0.5)], H)),
    );
  }
  const onHeadFrom = ({ on }: Place): Vec =>
    on === "crown"
      ? [0, figure.crown, J.head[2]]
      : on === "mouth"
        ? figure.mouth
        : on === "chin"
          ? figure.chin
          : eyes;

  return {
    ...{ meeting, limb, aimed, shoulderOf, pointOf, touched },
    at: (t, planning) => {
      now = t;
      planned = planning;
    },
  };
}
