// Puts everything in a line where it belongs: the fields under their own names, and
// what stands in the wrong place, inside a hand or outside of one, in the right one.
// What the fields say is read in score-of.ts.
import { isObject } from "../../json/index.ts";
import { doing, limits, look, words, type Note } from "../book/index.ts";
import { handKeys, readHand } from "../hand/index.ts";
import { number, plain } from "../text/index.ts";

export type Line = Record<string, unknown>;

// The names that a field of a line may have, and which field each of them is.
const fieldNames: Record<string, string> = {
  do: "do",
  action: "do",
  gesture: "do",
  skill: "do",
  left: "left",
  lefthand: "left",
  leftarm: "left",
  right: "right",
  righthand: "right",
  rightarm: "right",
  both: "both",
  hands: "both",
  bothhands: "both",
  arms: "both",
  head: "head",
  eyes: "eyes",
  gaze: "eyes",
  face: "face",
  expression: "face",
  body: "body",
  torso: "body",
  feet: "feet",
  foot: "feet",
  legs: "feet",
  stand: "feet",
  walk: "feet",
  step: "feet",
  turn: "feet",
  feel: "feel",
  style: "feel",
  manner: "feel",
  mood: "mood",
  draw: "draw",
  drawing: "draw",
  board: "draw",
  paper: "draw",
  sheet: "draw",
  view: "view",
  camera: "view",
  for: "for",
  hold: "for",
  seconds: "for",
  beats: "for",
  then: "then",
  next: "then",
  steps: "then",
  bpm: "bpm",
  tempo: "bpm",
  lasts: "lasts",
  length: "lasts",
  duration: "lasts",
  repeat: "repeat",
  times: "repeat",
  zh: "zh",
};
// The field that is meant by a name, if it is one.
export const fieldOf = (name: string): string | undefined =>
  fieldNames[plain(name)];
// Whether that name in a line is a drawing.
export const drawsBy = (name: string): boolean => fieldOf(name) === "draw";

// Fields that are hers as a whole, and never a hand's.
const wholly = new Set("head eyes face body feet mood view draw".split(" "));

// The same line with every field under its own name. What belongs nowhere is noted.
export function inOrder(line: Line, note: Note): Line {
  const out: Line = {};
  const hand: Line = {};
  for (const [name, v] of Object.entries(line)) {
    const field = fieldOf(name);
    // {"turn":360} is {"feet":"turn 360"}.
    if (field === "feet" && /^(turn|step)$/.test(plain(name)))
      out.feet = [out.feet, `${plain(name)} ${v}`].filter(Boolean).join(", ");
    else if (field) out[field] = v;
    else if (isOfHand(name, v)) hand[name] = v;
    else stray(out, name, v, note);
  }
  for (const side of ["left", "right", "both"]) outOfHand(out, side);
  if (Object.keys(hand).length) intoHand(out, hand, note);
  return out;
}

const isOfBody = (name: string, v: unknown) =>
  plain(name) in limits.body && number(v) !== undefined;
// {"fingers":"V"} without a hand. {"move":"nod"} may be the head's.
function isOfHand(name: string, v: unknown): boolean {
  const word = plain(name);
  if (isOfBody(name, v) || !handKeys[word]) return false;
  return (
    word !== "move" ||
    typeof v !== "string" ||
    look(v, words.move, "", { ignored: [], feel: {} }).length > 0
  );
}
// A name that belongs further in, {"lean":10}, or that is itself what she does,
// {"nod":"x2"}, or how, {"slow":true}.
function stray(out: Line, name: string, v: unknown, note: Note) {
  const word = plain(name);
  if (isOfBody(name, v))
    out.body = isObject(out.body)
      ? { ...out.body, [word]: v }
      : { ...(out.body ? { do: out.body } : {}), [word]: v };
  else if (words.feel.has(word))
    out.feel = isObject(out.feel)
      ? { ...words.feel.get(word), ...out.feel }
      : [out.feel, word].filter(Boolean).join(", ");
  else if (doing.has(word) || word === "move") {
    const more = typeof v === "object" || v === true ? "" : v;
    const does = [word !== "move" && word, more].filter(Boolean).join(" ");
    out.do = [out.do, does].filter(Boolean).join(", ");
  } else note.ignored.push(`"${name}"`);
}

// What is hers as a whole but was written inside a hand.
function outOfHand(out: Line, side: string) {
  const hand = out[side];
  if (!isObject(hand)) return;
  const own: Line = {};
  for (const [name, v] of Object.entries(hand)) {
    const field = fieldOf(name);
    if (handKeys[plain(name)] || !field || !wholly.has(field)) own[name] = v;
    else out[field] ??= v;
  }
  out[side] = own;
}
// What a hand does without a hand: both, if it takes two, or else the one
// that does something, or else the right one.
function intoHand(out: Line, hand: Line, note: Note) {
  const quiet: Note = { ...note, ignored: [], feel: {} };
  const { move, fingers, at } = readHand(hand, quiet, "right");
  const named = ["both", "left", "right"].filter((n) => out[n]);
  const two = move?.meets || fingers?.meets || at?.on === "hand";
  for (const n of named.length ? named : [two ? "both" : "right"]) {
    const has = out[n];
    if (isObject(has)) out[n] = { ...hand, ...has };
    else if (!has) out[n] = { ...hand };
  }
}
