// The parts of her that work out a frame, made for one figure and joined to each
// other, and the time of that frame. Each is a folder of its own.
import { createHands, createHolding, type Hands } from "../../arms/index.ts";
import { createFace, type HerFace } from "../../face/index.ts";
import {
  createShape,
  weigh,
  type Figure,
  type Shape,
} from "../../figure/index.ts";
import {
  createGround,
  createLegs,
  type Ground,
  type Legs,
} from "../../legs/index.ts";
import { createPosture, type Posture } from "../../posture/index.ts";
import { createLife, type Life } from "../../timing/index.ts";
import { createFraming, createView, type View } from "../../view/index.ts";

export type Parts = {
  now: number; // the time of the last frame, seconds
  readonly her: Shape; // how she is built, and where each bone is now
  readonly life: Life; // her mood, her voice and chance
  readonly view: View; // from where she is seen
  readonly ground: Ground; // where she stands and her feet
  readonly face: HerFace;
  readonly legs: Legs;
  readonly posture: Posture; // her trunk and head
  readonly hands: Hands; // and what is in them
};

// Somebody of that figure. Chance goes by the seed. Cannot is called when a hand
// does not get where a line wants it.
export function createParts(
  figure: Figure,
  seed: number,
  cannot: (id: number, why: string) => void,
): Parts {
  const life = createLife(seed);
  const her = createShape(figure);
  const framing = createFraming();
  const view = createView(framing);
  const ground = createGround(her, life, view);
  const face = createFace(her, life, ground, view);
  const legs = createLegs(her, ground, weigh(figure));
  const posture = createPosture(her, life, ground, legs, face);
  const hands = createHands(
    her,
    life,
    framing,
    posture,
    (reach) => createHolding(her, reach),
    legs.lying,
    cannot,
  );
  return { now: 0, her, life, view, ground, face, legs, posture, hands };
}
