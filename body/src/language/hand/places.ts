// The places for a hand: of a word, on a limb, on a thing she wears; and new ones
// made of them, between two or on her other side. What a line says of a place is read
// in read-place.ts; where it is on her at the moment is worked out in ../../arms.
import { add, times, unit, type Vec } from "../../maths/index.ts";
import { other, type Place, type Side } from "../../score/index.ts";
import type { Worn } from "../../wears/index.ts";
import { places, type Found, type PlaceWord } from "../book/index.ts";
import { waysOf } from "./facing.ts";

// The place that a word means.
export const placeOf = (entry: PlaceWord): Place => ({
  on: entry.on,
  at: entry.at,
  sign: entry.sign,
  part: entry.part,
  loose: entry.loose,
  free: entry.on === "arm" || (entry.on === "chest" && entry.at[2] > 0.4),
  ...waysOf(entry),
});

// A place on the limb of that side.
export const onLimb = (entry: PlaceWord, side: Side, off?: Vec): Place => {
  const place = placeOf(entry);
  const [x, y, z] = place.at;
  return {
    ...place,
    ...{ bone: `${side}${entry.bone}`, off, touch: place.touch ?? "fingers" },
    at: [side === "left" ? x : -x, y, z],
  };
};
// A place on a thing she wears, for the hand of that side. A hand lies on the
// outside of a thing, not in the middle of it.
export const placeOn = (
  { bone, at, size, touch }: Worn,
  side: Side,
  off?: Vec,
): Place => ({
  ...{ on: "bone", bone, off, free: false, touch: "fingers" },
  at:
    touch?.[side] ??
    times(
      at,
      1 + Math.min(0.3 * size, 0.04) / Math.max(0.05, Math.hypot(...at)),
    ),
  metres: true,
});

// The places on her for a hand of that side, by name.
export type Named = { name: string; zh: string; place: Place };
export const placesOn = (side: Side): Named[] =>
  Object.entries(places)
    .filter(([, e]) => e.on !== "arm" && e.on !== "hand")
    .map(([name, entry]) => ({
      ...{ name, zh: entry.zh },
      place:
        entry.on === "bone"
          ? onLimb(entry, isArm(entry) ? other[side] : side)
          : placeOf(entry),
    }));
// A hand reaches her other arm, never its own.
export const isArm = ({ bone = "" }: PlaceWord): boolean =>
  /Arm|Hand/.test(bone);

// The other hand, and where the two meet if that is said: in the middle of her,
// unless a side is named.
export function meeting(
  hand: PlaceWord,
  at: Found<PlaceWord>[],
  off?: Vec,
): Place {
  if (!at.length) return { ...placeOf(hand), by: undefined, off };
  const place = between(at.map((w) => placeOf(w.entry)));
  const named = at.find((w) => w.side)?.side;
  const x = named ? place.at[0] * (named === "left" ? 1 : -1) : 0;
  const by: Place = { ...place, at: [x, place.at[1], place.at[2]] };
  return { ...placeOf(hand), by, off };
}

// The same place on her other side. An arm reaches past her middle only so
// far, in front of her, and lies along her body there.
export const beyond = (place: Place): Place => {
  const [x, y, z] = place.at;
  if (place.on === "hand") return place;
  if (place.on !== "chest" && place.on !== "hips")
    return {
      ...place,
      at: [-x, y, z],
      palm: place.palm && [-place.palm[0], place.palm[1], place.palm[2]],
      sign: undefined,
    };
  return {
    ...place,
    at: [-Math.min(x, 0.5), Math.max(y, -1.2), Math.max(z, 0.62)],
    palm: [0, 0, -1],
    tips: unit([-1, y < -0.7 ? -0.5 : 0.7, 0], [0, 1, 0]),
    elbow: undefined,
    sign: undefined,
  };
};

// The one between several, which are all on the same part of her.
export const between = (all: Place[]): Place => {
  const mean = (of: (p: Place) => Vec | undefined) => {
    const each = all.map(of).filter((v) => v !== undefined);
    return each.length === all.length
      ? times(
          each.reduce((sum, v) => add(sum, v)),
          1 / each.length,
        )
      : undefined;
  };
  const way = (of: (p: Place) => Vec | undefined) => {
    const v = mean(of);
    return v && Math.hypot(...v) > 0.2 ? unit(v, [0, 0, 1]) : undefined;
  };
  const [first] = all;
  // Two directions of an arm are the one between them, no shorter.
  const long = Math.max(...all.map((p) => Math.hypot(...p.at)));
  const at = mean((p) => p.at) ?? first.at;
  return {
    ...first,
    at: first.on === "arm" ? times(unit(at), long) : at,
    loose: all.every((p) => p.loose),
    palm: way((p) => p.palm),
    tips: way((p) => p.tips),
    elbow: way((p) => p.elbow),
    sign: undefined,
    free: all.some((p) => p.free),
  };
};
