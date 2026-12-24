// Her words as the files in body/data have them, with their types: score.json (the
// words of each part of her), skills.json (movements by name, and moods) and
// view.json (from where she is seen). This is the one place where these files are
// read. A word with a new field needs that field here and in kinds.ts.
import score from "../../../data/score.json" with { type: "json" };
import skills from "../../../data/skills.json" with { type: "json" };
import view from "../../../data/view.json" with { type: "json" };
import {
  checked,
  eachOf,
  isFlag,
  isNumber,
  isObject,
  isString,
  isVec,
  listOf,
  maybe,
  numbers,
  objectOf,
  oneOf,
} from "../../json/index.ts";
import type { Touch } from "../../score/index.ts";
import type {
  EyesWord,
  FaceWord,
  FacingWord,
  Far,
  FeelWord,
  FeetWord,
  FingersWord,
  GoWord,
  Limited,
  LineWord,
  MoveWord,
  PlaceWord,
  PoseWord,
  Ranges,
  ViewWord,
} from "./kinds.ts";

const named = {
  zh: isString,
  also: maybe(listOf(isString)),
  rare: maybe(isFlag),
  say: maybe(isString),
};
const isFar = (v: unknown): v is Far => isNumber(v) || numbers(v, 2);
const isPair = (v: unknown): v is [number, number] => numbers(v, 2);

const some = maybe(isNumber);
const text = maybe(isString);
const flag = maybe(isFlag);
const far = maybe(isFar);
export const touching = [
  "tip",
  "fingers",
  "palm",
  "knuckles",
  "back",
  "wrist",
] as const satisfies readonly Touch[];
const touch = maybe(oneOf(touching));
const byHands = maybe(oneOf<"hand">(["hand"]));
const isMove = (v: unknown): v is Record<string, number | boolean> =>
  isObject(v) && Object.values(v).every((x) => isNumber(x) || isFlag(x));
const isShapes = (v: unknown): v is Record<string, number> =>
  isObject(v) && Object.values(v).every(isNumber);
const isPreset = (v: unknown): v is [string, number] | null =>
  v === null ||
  (Array.isArray(v) && v.length === 2 && isString(v[0]) && isNumber(v[1]));

export const fingers = eachOf<FingersWord>(
  "score.json, fingers",
  score.fingers,
  {
    ...named,
    digits: isString,
    ...{ fan: some, pinch: some, hook: some, opposed: some },
    ...{ sign: flag, touch, palm: text, tips: text, at: byHands },
  },
);
export const at = eachOf<PlaceWord>("score.json, at", score.at, {
  ...named,
  on: oneOf([
    ...(["head", "crown", "mouth", "chin", "chest", "hips"] as const),
    ...(["arm", "hand", "bone", "floor", "page"] as const),
  ]),
  ...{ bone: text, at: isVec, palm: text, tips: text, elbow: maybe(isVec) },
  ...{ touch, part: touch, sign: maybe(isVec), loose: flag },
});
export const facing = eachOf<FacingWord>("score.json, facing", score.facing, {
  ...named,
  ...{ to: isVec, hers: flag },
});
export const move = eachOf<MoveWord>("score.json, move", score.move, {
  ...named,
  ...{ rate: some, times: some, pulse: flag, ripple: some, at: byHands },
  ...{ side: far, wrist: far, bend: far, twist: far, curl: far },
  ...{ x: far, y: far, z: far, in: far },
});
const pose = (part: string, table: unknown) =>
  eachOf<PoseWord>(`score.json, ${part}`, table, {
    ...named,
    ...{ turn: some, up: some, tilt: some, poke: some, lean: some, side: some },
    ...{ chest: some, hips: some, shoulders: some, rise: some, apart: some },
    ...{ lift: some, headUp: some, on: text, move: maybe(isMove) },
    go: maybe(
      objectOf<GoWord>({
        ...{ turn: some, side: some, near: some, jump: some, to: some },
        face: some,
      }),
    ),
  });
export const head = pose("head", score.head);
export const body = pose("body", score.body);
export const eyes = eachOf<EyesWord>("score.json, eyes", score.eyes, {
  ...named,
  to: maybe(oneOf(["you", "hand"])),
  ...{ turn: some, up: some, lids: some, sign: flag },
});
export const face = eachOf<FaceWord>("score.json, face", score.face, {
  ...named,
  ...{ shapes: maybe(isShapes), preset: maybe(isPreset), lids: some },
  ...{ wink: flag, sign: flag },
});
export const feet = eachOf<FeetWord>("score.json, feet", score.feet, {
  ...named,
  ...{ put: maybe(listOf(isNumber)), carries: flag, air: flag },
});
export const feel = eachOf<FeelWord>("score.json, feel", score.feel, {
  ...named,
  ...{ speed: some, size: some, soft: some, life: some },
});

const isRanges = (v: unknown): v is Ranges =>
  isObject(v) && Object.values(v).every(isPair);
export const limits = checked<Record<Limited, Ranges>>(
  "score.json, limits",
  score.limits,
  { body: isRanges, head: isRanges, hand: isRanges, go: isRanges },
);

export const views = eachOf<ViewWord>("view.json", view, {
  ...named,
  ...{ side: some, either: flag, up: some, near: some, usual: flag },
  at: maybe(oneOf(["face", "hands", "left", "right", "feet", "whole"])),
});

const lines = (what: string, table: unknown) => {
  const is = (v: unknown): v is Record<string, LineWord & { zh: string }> =>
    isObject(v) && Object.values(v).every((l) => isObject(l) && isString(l.zh));
  if (is(table)) return table;
  throw new Error(`skills.json, ${what}: a line has no "zh"`);
};
export const moves = lines("moves", skills.moves);
export const moods = lines("moods", skills.moods);
