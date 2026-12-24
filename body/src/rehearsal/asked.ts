// What is asked of her hands at the moment, and where the places for them are, in
// the space she is seen in: the part of a Stand that her movements know.
import {
  about,
  add,
  degree,
  size,
  sub,
  turned,
  type Vec,
} from "../maths/index.ts";
import type { Frame, Motion } from "../motion/index.ts";
import { placesOn } from "../language/index.ts";
import { other, type Place, type Side } from "../score/index.ts";
import type { Asked, Stand } from "./stance/index.ts";

// A place on her that was asked for as it is, by its name.
const nameOf = (side: Side, { on, bone, at, off }: Place) =>
  off
    ? undefined
    : placesOn(side).find(
        ({ place }) =>
          place.on === on &&
          place.bone === bone &&
          size(sub(place.at, at)) < 1e-6,
      )?.name;

/** The places for each hand now, and what was asked of it. */
export function handsAsked(
  motion: Pick<Motion, "asked" | "places">,
  frame: Frame,
): Pick<Stand, "places" | "asked"> {
  // From the space in which her movements are worked out.
  const [x, z, yaw] = frame.ground;
  const round = about([0, 1, 0], yaw * degree);
  const outside = (p: Vec): Vec => add(turned(round, p), [x, 0, z]);
  const places = (side: Side) =>
    motion
      .places(side)
      .map(({ name, point }) => ({ name, point: outside(point) }));
  const wanted = motion.asked();
  const asked = (side: Side): Asked | undefined => {
    const its = wanted[side];
    return (
      its && {
        place: its.hand.at && nameOf(side, its.hand.at),
        beyond:
          its.hand.at?.on === "bone"
            ? nameOf(other[side], its.hand.at)
            : undefined,
        point: its.point && outside(its.point),
        miss: its.miss,
        there: its.there,
        touches: !!its.touch,
        straight: its.hand.at?.on === "arm" && size(its.hand.at.at) > 0.95,
      }
    );
  };
  return {
    places: { left: places("left"), right: places("right") },
    asked: { left: asked("left"), right: asked("right") },
  };
}
