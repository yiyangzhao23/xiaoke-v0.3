// What has to be known of her to say how she stands. Who reads it: a rehearsal
// from her movements alone (../look.ts), three-vrm/read from a model.
import type { Mine } from "../../arms/index.ts";
import {
  cross,
  degree,
  dot,
  sub,
  unit,
  type Quat,
  type Vec,
} from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";

// Everything is in metres as the player sees it: x to the right of the
// picture, y up, z towards the player. So x is to her left when she faces
// the player.
export type Stand = {
  joint: Record<string, Vec>; // where her joints are
  rest: Record<string, Vec>; // and where they are in the T pose
  palm: Record<Side, Vec>; // the middle of each hand
  fingers: Record<Side, Vec[]>; // and the outer joints of its fingers
  // How the joints of her fingers are turned, from the T pose.
  turns: Record<Side, Record<string, Quat>>;
  crown: number; // from her head's joint up to the top of it
  head: { front: Vec; up: Vec };
  // The way her eyes look and how far they are closed, as far as she does it
  // on purpose: a blink or an idle glance is no news to her.
  gaze?: Vec;
  player: Vec; // where the player looks from
  // Where a point is in the player's picture: to the right and up, 0 in the
  // middle and 1 at the edges.
  seen: (p: Vec) => readonly [number, number];
  // Where the places for each hand are, and what was asked of the hand.
  places: Record<Side, { name: string; point: Vec }[]>;
  asked: Partial<Record<Side, Asked>>;
  holds?: Mine; // what is in them
  lids: readonly [number, number]; // left, right: 1 is closed
  face: Record<string, number>; // how far each shape of her face has moved
  fine: boolean; // whether the face has the detailed shapes
  talking: boolean;
  doing: string; // the lines that are going on, in her own words
};
/** What was asked of a hand, and how far it has come. */
export type Asked = {
  place?: string; // the name of the place, if it has one
  beyond?: string; // or of a place that is on her other side
  point?: Vec; // where the hand, or the part of it that touches, belongs
  miss: number; // how far it is from there
  touches: boolean; // or it only has to be near
  there: boolean; // it has had its time
  straight: boolean; // the arm was to be stretched
};

export const sides = ["left", "right"] as const;
/** Her left and right, in words. */
export const her = { left: "左", right: "右" } as const;

/** Her own directions and the way to the player, all level. */
export type Ways = { front: Vec; left: Vec; toPlayer: Vec };
/** From the joints of her legs: they stay level when she bows or twists. */
export function waysOf({ joint: j, player }: Stand): Ways {
  const left = flat(sub(j.leftUpperLeg, j.rightUpperLeg));
  return {
    left,
    front: cross(left, [0, 1, 0]),
    toPlayer: flat(sub(player, j.hips)),
  };
}

/** The same direction, but level. */
export const flat = ([x, , z]: Vec): Vec => unit([x, 0, z], [0, 0, 1]);
/** Between two directions, in degrees. */
export const angle = (a: Vec, b: Vec): number =>
  Math.acos(Math.max(-1, Math.min(1, dot(unit(a), unit(b))))) / degree;
/** Turned further than this from the player, in degrees, her face is not seen. */
export const away = 100;
