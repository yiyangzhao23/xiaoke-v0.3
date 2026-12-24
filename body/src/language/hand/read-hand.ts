// Reads what one hand does: a text such as "V at cheek, bend x2", or an object with
// a field for each part of it. The parts are read in fingers.ts, read-place.ts,
// facing.ts, and the movement here.
import { isObject } from "../../json/index.ts";
import { belongings } from "../../items/index.ts";
import type { Hand, Move, Side } from "../../score/index.ts";
import {
  look,
  moveOf,
  readFeel,
  touching,
  words,
  type Named,
  type Note,
  type Table,
} from "../book/index.ts";
import { plain, present } from "../text/index.ts";
import { readFacing } from "./facing.ts";
import { readDigits, readFingers } from "./fingers.ts";
import { overHand } from "./over.ts";
import { placeOf } from "./places.ts";
import { readPlace } from "./read-place.ts";

// The names that the fields of a hand may have in a line.
export const handKeys: Record<string, keyof Hand | "feel"> = {
  feel: "feel",
  manner: "feel",
  fingers: "fingers",
  shape: "fingers",
  hand: "fingers",
  at: "at",
  place: "at",
  position: "at",
  to: "at",
  palm: "palm",
  facing: "palm",
  tips: "tips",
  elbow: "elbow",
  with: "touch",
  touch: "touch",
  pointing: "tips",
  move: "move",
  motion: "move",
  movement: "move",
  holds: "holds",
  hold: "holds",
  has: "holds",
  takes: "holds",
};

// What a hand does as `value` says it. `base` is what it does now, for "now".
export function readHand(
  value: unknown,
  note: Note,
  side: Side,
  base?: Hand,
): Hand {
  if (typeof value === "string" && present.test(value)) {
    const rest = value.replace(present, " ");
    const now = base ?? resting();
    return plain(rest) ? overHand(now, readHand(rest, note, side)) : now;
  }
  if (value === null || value === "rest" || value === "none") return resting();
  if (typeof value === "number") return handInWords(String(value), note, side);
  if (Array.isArray(value)) return handInWords(value.join(", "), note, side);
  if (typeof value === "string") return handInWords(value, note, side);
  return isObject(value) ? handByFields(value, note, side, base) : {};
}
// Undefined fields say nothing; a field that is present but undefined takes
// back what was said below it, and the body decides again.
function resting(): Hand {
  const down = words.at.get("down");
  return {
    at: down && placeOf(down),
    fingers: undefined,
    move: undefined,
  };
}

// "V at cheek, bend x2" or "2 cheek": each word says itself which part it is.
function handInWords(text: string, note: Note, side: Side): Hand {
  const hand: Hand = {};
  const say = (piece: string): boolean => {
    const quiet: Note = { ...note, ignored: [], did: undefined };
    const whole = <W extends Named>(index: Table<W>) => {
      quiet.ignored = [];
      const found = look(piece, index, "hand", quiet);
      return found.length > 0 && !quiet.ignored.length;
    };
    const thing = readHolds(piece);
    if (thing) hand.holds = thing;
    else if (readDigits(piece) || whole(words.fingers))
      hand.fingers = readFingers(piece, quiet);
    else if (!/\d/.test(piece) && whole(words.at))
      hand.at = readPlace(piece, quiet, side);
    else if (whole(words.move)) hand.move = readMove(piece, quiet);
    else return false;
    return true;
  };
  for (const piece of text.split(/[,;，、]|\bat\b|\bon\b|\bwith\b/))
    if (plain(piece) && !say(piece))
      for (const word of piece.match(/\S+(\s+([x×]\s*\d+|\d*\.\d+))?/g) ?? [])
        if (!say(word)) note.ignored.push(`hand "${word}"`);
  return overHand({}, hand);
}

// {"fingers":"V","at":"cheek","move":"bend x2"}
function handByFields(
  value: Record<string, unknown>,
  note: Note,
  side: Side,
  base?: Hand,
): Hand {
  const hand: Hand = {};
  let changed = false; // it starts from what the hand does now
  for (const [name, v] of Object.entries(value)) {
    const field = handKeys[plain(name)];
    if (field === "fingers") hand.fingers = readFingers(v, note);
    else if (field === "feel") Object.assign(note.feel, readFeel(v, note));
    else if (field === "at") {
      hand.at = readPlace(v, note, side, base ?? resting());
      changed ||= present.test([v].flat().join(" "));
    } else if (field === "palm" || field === "tips" || field === "elbow")
      hand[field] = readFacing(v, field, note, side);
    else if (field === "move") hand.move = readMove(v, note);
    else if (field === "holds") {
      hand.holds = readHolds(v);
      if (hand.holds === undefined) note.ignored.push(`holds "${v}"`);
    } else if (field === "touch") {
      const part = touching.find((n) => plain(String(v)).startsWith(n));
      if (part) hand.touch = part;
      else note.ignored.push(`with "${v}"`);
    } else note.ignored.push(`"${name}"`);
  }
  return overHand(changed ? base : undefined, hand);
}

// How a hand moves: "wave x3", or {"do":"wave","rate":1.5}.
function readMove(value: unknown, note: Note): Move | undefined {
  if (value === null || value === "none") return undefined;
  if (typeof value === "string") {
    const [first, ...more] = look(value, words.move, "move", note);
    if (!first) return undefined;
    const move = moveOf(first.entry, "hand", first.amount, first.times);
    // Two movements at once: the parts add up, the first sets the pace.
    for (const w of more)
      move.parts = {
        ...moveOf(w.entry, "hand", w.amount).parts,
        ...move.parts,
      };
    return move;
  }
  if (isObject(value)) {
    const base = value.do ?? value.name ?? value.word;
    const known =
      typeof base === "string" ? words.move.get(plain(base)) : undefined;
    return moveOf({ ...known, ...value }, "hand");
  }
  note.ignored.push("move");
  return undefined;
}

// A thing that she has with her, by one of its names, as it is written in a line: its
// id, "" for none, and nothing if she has no such thing.
function readHolds(value: unknown): string | undefined {
  if (value === null || value === "" || value === "none") return "";
  const said = plain(String(value));
  // Board and pen belong to drawing, and come by themselves.
  return belongings.things.find(
    ({ id, name, also, page, hold }) =>
      !page &&
      hold &&
      [id, name, ...(also ?? [])].some((n) => plain(n) === said),
  )?.id;
}
