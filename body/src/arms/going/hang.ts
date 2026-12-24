// A hand that nobody asks for anything: it hangs beside her, swings when she walks, and
// lies on her skirt when her knee is up before her.
import {
  add,
  between,
  carry,
  clamp,
  drift,
  ease,
  sub,
  times,
  unit,
  type Vec,
} from "../../maths/index.ts";
import type { Place, Side } from "../../score/index.ts";
import type { Goal, Hers } from "./goal.ts";

export type Hangs = (
  side: Side,
  place: Place,
  shoulder: Vec,
  planning: boolean,
) => Goal;

// How her free hands hang.
export function createHangs({
  her,
  life,
  moment,
}: Pick<Hers, "her" | "life" | "moment">): Hangs {
  const { figure, W, upper, fore, body } = her;
  // How much each lies on her skirt; it takes a moment to get there, and to leave.
  const laps = {
    left: { is: 0, was: 0, at: -1 },
    right: { is: 0, was: 0, at: -1 },
  };
  function lying(side: Side, wants: number) {
    const { now, frameTime } = moment;
    const lap = laps[side];
    if (lap.at !== now) {
      lap.was = now - lap.at > 0.15 ? wants : lap.is;
      lap.at = now;
    }
    const most = 2.2 * frameTime;
    return (lap.is = lap.was + clamp(wants - lap.was, -most, most));
  }
  return (side, place, shoulder, planning) => {
    const s = side === "left" ? 1 : -1;
    const hang = add(
      shoulder,
      times(
        [
          (place.at[0] + 0.012 * drift(11 + s, life.clock * 0.4)) * s,
          place.at[1],
          place.at[2] + 0.015 * drift(14 + s, life.clock * 0.33),
        ],
        upper + fore,
      ),
    );
    // Against her legs, and with a bent elbow, when she walks or dances.
    const { along } = life;
    const goes = add(hang, [
      0.05 * along * s * upper,
      0.24 * along * upper,
      (0.3 * along + 0.75 * along * life.steps * s) * upper,
    ]);
    // When her knee comes up it lies on her skirt there, and so it does where it
    // would lie on the floor.
    const need = upper + fore + figure.reach;
    const hip = body[side + "UpperLeg"].p;
    const knee = body[side + "LowerLeg"].p;
    const level = 1 - Math.abs(unit(sub(knee, hip))[1]);
    const from = (most: number, over: number) =>
      ease((most * need - shoulder[1]) / (over * need));
    const wants = Math.max(
      from(1.36, 0.3),
      (1 - along) * from(1.72, 0.36) * ease((level - 0.15) / 0.3),
    );
    const much = planning ? wants : lying(side, wants);
    const lap = add(between(hip, knee, 0.42), [0, 0.38 * W, 0]);
    const onIt = () =>
      carry([s, 0, 0], [0, -1, 0], unit(sub(knee, hip)), [0, -1, 0]);
    return {
      wrist: between(goes, lap, much),
      palm: [-s, 0, 0],
      lies: much ? { much, hand: onIt() } : undefined,
    };
  };
}
