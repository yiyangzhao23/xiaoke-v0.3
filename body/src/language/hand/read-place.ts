// Reads where a hand is to be: a word, a thing she wears, numbers, or from where the
// hand is now. The places themselves are made in places.ts.
import { add, clamp, times, unit, vec, type Vec } from "../../maths/index.ts";
import { other, type Hand, type Place, type Side } from "../../score/index.ts";
import { isObject } from "../../json/index.ts";
import { findThing } from "../../wears/index.ts";
import {
  look,
  words,
  type Found,
  type Note,
  type PlaceWord,
} from "../book/index.ts";
import { number, plain, present } from "../text/index.ts";
import {
  between,
  beyond,
  isArm,
  meeting,
  onLimb,
  placeOf,
  placeOn,
} from "./places.ts";

const across = /\b(across|other|opposite)\b/i;

// "cheek", "up+out", "left shoe", [0.8, 0.2, 1] or ["cheek", 0.2, 0, 0.1]. `base` is
// what the hand does now. Nothing is given back if there is no place in it.
export function readPlace(
  value: unknown,
  note: Note,
  side: Side,
  base?: Hand,
): Place | undefined {
  const { text, numbers } = apart(value);
  const v = vec((k) => clamp(numbers[k] ?? 0, -4, 4));
  if (text && present.test(text) && base?.at) {
    const { off = [0, 0, 0], ...at } = base.at;
    return { ...at, loose: false, off: add(off, v) };
  }
  // A place and how far from it.
  const off = numbers.length >= 2 ? v : undefined;
  const thing =
    text &&
    note.things &&
    !words.at.has(plain(text)) &&
    findThing(text, note.things, side);
  if (thing) return placeOn(thing, side, off);
  const found =
    text && number(text) === undefined
      ? look(
          text.replace(across, " ").replace(/\+/g, " "),
          words.at,
          "place",
          note,
        )
      : [];
  if (text && found.length)
    return placeIn(found, side, across.test(text), numbers.length, v);
  if (off) return { on: "chest", at: off, free: false };
  if (value !== null && !text) note.ignored.push("place");
  return undefined;
}

// The words and the numbers of what is written.
function apart(value: unknown): { text?: string; numbers: number[] } {
  const list: unknown[] = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? [
          value.replace(/[-+]?\d*\.?\d+/g, " ").replace(/[[\]+]/g, " "),
          ...(value.match(/[-+]?\d*\.?\d+/g) ?? []),
        ]
      : isObject(value)
        ? [value.x, value.y, value.z]
        : [];
  return {
    text: list.find((v): v is string => typeof v === "string" && !!plain(v)),
    numbers: list.map(number).filter((n) => n !== undefined),
  };
}

// The place that the words mean together, with `count` numbers beside them.
function placeIn(
  found: Found<PlaceWord>[],
  side: Side,
  farSide: boolean,
  count: number,
  v: Vec,
): Place {
  const off = count >= 2 ? v : undefined;
  const hand = found.find((w) => w.entry.on === "hand");
  if (hand)
    return meeting(
      hand.entry,
      found.filter((w) => w !== hand),
      off,
    );
  const last = found[found.length - 1];
  if (last.entry.on === "bone") {
    // Of her arms the other one; of her legs the one on that side.
    const own = isArm(last.entry) || farSide ? other[side] : side;
    return onLimb(last.entry, last.side ?? own, off);
  }
  // Two places are the one between them, if they are on the same part of her.
  const each = found
    .filter((w) => w.entry.on === last.entry.on)
    .map((w) => placeOf(w.entry));
  let place = each.length > 1 ? between(each) : each[0];
  // The other cheek, or the left one for her right hand.
  if (farSide || (last.side && last.side !== side)) place = beyond(place);
  // How far the arm is stretched that way.
  if (place.on === "arm" && count === 1)
    place = { ...place, at: times(unit(place.at), clamp(v[0], 0.3, 1)) };
  return off ? { ...place, off } : place;
}
