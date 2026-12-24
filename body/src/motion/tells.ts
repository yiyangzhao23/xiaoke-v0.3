// What she can tell about herself at the moment: what was asked of her and holds,
// what she has in her hands, where a hand can go. Nothing here changes anything.
import { size } from "../maths/index.ts";
import { placeOn, placesOn } from "../language/index.ts";
import { onArm } from "../arms/index.ts";
import type { Worn } from "../wears/index.ts";
import type { Parts } from "./her/index.ts";
import type { Motion } from "./types.ts";

// What one body with those things on it tells: Motion says what each of them is.
export function createTells(
  parts: Parts,
  things: Worn[],
): Pick<Motion, "asked" | "holds" | "places" | "inspect"> {
  const { her, view, ground, face, legs, posture, hands } = parts;
  return {
    asked() {
      const { yaw, x, z } = ground.goesTo();
      return {
        left: hands.wanted("left"),
        right: hands.wanted("right"),
        body: posture.asked(),
        eyes: face.asked(parts.now),
        ...{ turn: yaw, x, z },
        moving: ground.moving(parts.now) || hands.moving(),
      };
    },
    holds: () => hands.holding.mine(ground.own(view.viewer())),
    places: (side) =>
      [
        ...placesOn(side),
        // What is on its own arm goes wherever the hand goes.
        ...things
          .filter((t) => !(onArm(t.bone) && t.bone.startsWith(side)))
          .map((t) => ({ name: t.name, zh: t.name, place: placeOn(t, side) })),
      ].map(({ name, zh, place }) => ({
        ...{ name, zh },
        point: hands.pointOf(side, place, place.at),
      })),
    inspect: () => ({
      solid: her.solid.map((ball) => ({ ...ball, at: her.placed(ball) })),
      inside: (p) => size(her.inside(p, 0)),
      arm: hands.arm,
      body: her.body,
      feet: ground.feet,
      changing: legs.changing(),
      ground: ground.stands(),
    }),
  };
}
