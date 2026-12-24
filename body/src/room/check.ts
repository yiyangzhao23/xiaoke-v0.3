// What a thing in a JSON file has to have, field by field, for ../json. What the
// fields mean is told in room.ts.
import {
  isFlag,
  isNumber,
  isObject,
  isString,
  isVec,
  listOf,
  maybe,
  numbers,
  objectOf,
  type Fields,
} from "../json/index.ts";
import type { Quat } from "../maths/index.ts";
import type { Fingers } from "../score/index.ts";
import type { Grip, Own, Part } from "./room.ts";

type Pair = readonly [number, number];
const isPair = (v: unknown): v is Pair => numbers(v, 2);
const isQuat = (v: unknown): v is Quat => numbers(v, 4);
const isStraight = (v: unknown): v is Fingers["straight"] => numbers(v, 5);

// Only what a hand on a thing needs; the rest of Fingers belongs to her words.
type Held = Omit<Fingers, "name" | "meets" | "touch" | "palm" | "tips">;
const isFingers = objectOf<Held>({
  straight: isStraight,
  fan: isNumber,
  pinch: isNumber,
  hook: isNumber,
  opposed: isNumber,
  sign: isFlag,
});
const isGrip = objectOf<Grip>({
  at: isVec,
  palm: isVec,
  tips: isVec,
  fingers: isFingers,
});

export const ownFields: Fields<Own> = {
  id: isString,
  name: isString,
  also: maybe(listOf(isString)),
  size: isVec,
  solid: maybe(isFlag),
  sit: maybe(objectOf<NonNullable<Own["sit"]>>({ at: isVec, face: isNumber })),
  top: maybe(isNumber),
  hold: maybe(listOf(isGrip)),
  page: maybe(
    objectOf<NonNullable<Own["page"]>>({
      at: isVec,
      turn: isQuat,
      size: isPair,
    }),
  ),
  tip: maybe(isVec),
  mass: maybe(isNumber),
};

// A part has one of four forms, each with a field of its own.
export const isPart = (v: unknown): v is Part =>
  isObject(v) &&
  isString(v.color) &&
  maybe(isVec)(v.at) &&
  maybe(isVec)(v.turn) &&
  maybe(isFlag)(v.glows) &&
  ((isVec(v.box) && maybe(isNumber)(v.soft)) ||
    isVec(v.ball) ||
    (isVec(v.round) && maybe(isFlag)(v.open)) ||
    isPair(v.ring));
