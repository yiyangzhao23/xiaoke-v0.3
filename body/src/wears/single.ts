// Which loose pieces are one thing, and where that thing is on her. What it is
// called and how things are counted is in map.ts.
import type { Vec } from "../maths/index.ts";
import {
  around,
  halfOf,
  largestFirst,
  longest,
  middleOf,
  sumOf,
  type Box,
  type Piece,
} from "./piece.ts";
import { regionOf, type Region } from "./regions.ts";

export type Side = "left" | "right" | "middle"; // her own
export type Place = {
  on: string; // the human bone it moves with
  at: Vec; // its middle from that bone: outer, up, front, in metres
  size: number; // its longest side, in metres
  half: Vec; // from its middle to its sides, as at
};
/** One thing, and what it is made of. */
export type Single = { place: Place; side: Side; pieces: Piece[] };
/** Where each human bone begins. */
export type Joints = Record<string, Vec>;

// ---- which pieces belong together --------------------------------------------

// Loose pieces of one mesh are one thing if the middle of the smaller lies in
// the box of the larger, or if they are nearer than this share of their size.
// It fits butterflies of two wings, flowers of up to 53 petals and bows.
const near = 0.6;
function together(a: Piece, b: Piece): boolean {
  if (a.names[1] !== b.names[1]) return false;
  const [s, l] = longest(a) < longest(b) ? [a, b] : [b, a];
  const [m, n] = [middleOf(s), middleOf(l)];
  return (
    m.every((x, k) => x >= l.low[k] && x <= l.high[k]) ||
    Math.hypot(m[0] - n[0], m[1] - n[1], m[2] - n[2]) <
      (near * (longest(s) + longest(l))) / 2
  );
}

/** For things that are counted: the pieces of each. */
export function clusters(pieces: Piece[]): Piece[][] {
  const head = pieces.map((_, i) => i);
  const root = (i: number): number => (head[i] === i ? i : root(head[i]));
  pieces.forEach((a, i) => {
    for (let j = 0; j < i; j++)
      if (together(a, pieces[j])) head[root(i)] = root(j);
  });
  return grouped(pieces, (_, i) => root(i));
}

/** Clothes are one thing, however many pieces; shoes and gloves are two. */
export const garments = (pieces: Piece[]): Piece[][] =>
  grouped(pieces, (p) =>
    /foot|hand/.test(regionOf(p.on)) ? sideOf(middleOf(p)[0], longest(p)) : "",
  );

function grouped(
  pieces: Piece[],
  by: (p: Piece, i: number) => string | number,
): Piece[][] {
  const groups = new Map<string | number, Piece[]>();
  pieces.forEach((p, i) => {
    const key = by(p, i);
    groups.set(key, [...(groups.get(key) ?? []), p]);
  });
  return [...groups.values()];
}

// ---- where it is ---------------------------------------------------------------

/** Her side for something of that size, so far to her left. */
export const sideOf = (x: number, size: number): Side =>
  Math.abs(x) < Math.max(0.02, size / 6) ? "middle" : x > 0 ? "left" : "right";

const jointOf = (joint: Joints, bone: string): Vec =>
  joint[bone] ?? joint.hips ?? [0, 0, 0];

function placeOn(
  joint: Joints,
  bone: string,
  { at, half, side }: { at: Vec; half: Vec; side: Side },
): Place {
  const o = jointOf(joint, bone);
  const out = side === "right" ? -1 : 1;
  return {
    on: bone,
    at: [(at[0] - o[0]) * out, at[1] - o[1], at[2] - o[2]],
    size: 2 * Math.max(...half),
    half,
  };
}

/** Something that has no pieces of its own: it is where the bone begins. */
export function atBone(joint: Joints, bone: string): Single {
  const at = jointOf(joint, bone);
  const side = sideOf(at[0], 0);
  const place = placeOn(joint, bone, { at, half: [0, 0, 0], side });
  return { place, side, pieces: [] };
}

/** One thing made of these pieces. What is known of its place already is said. */
export function single(
  joint: Joints,
  pieces: Piece[],
  known: { on?: string; side?: Side; home?: Region } = {},
): Single {
  const box: Box = around(pieces);
  const at = middleOf(box);
  const side = known.side ?? sideOf(at[0], longest(box));
  // Clothes belong where such a thing is worn, if any of it is there: a long
  // top may hang on the hips for the most part.
  const holding = largestFirst(sumOf(pieces.map((p) => p.bones))).map(
    ([name]) => name,
  );
  let bone =
    known.on ??
    holding.find((name) => regionOf(name) === known.home) ??
    holding[0];
  // What lies across her middle moves with no single leg or arm.
  if (side === "middle" && /^(left|right)/.test(bone))
    bone = regionOf(bone) === "leg" ? "hips" : "upperChest";
  const place = placeOn(joint, bone, { at, half: halfOf(box), side });
  return { place, side, pieces };
}
