// A figure taken apart: what is known of each loose piece of it, and how pieces
// are measured and added up. Who takes a figure apart is three-vrm/read; what a
// piece is called is in names.ts.
import { vec, type Vec } from "../maths/index.ts";

/** How much there is of each: of bones, of colours. */
export type Amounts = Record<string, number>;

/** One loose piece. */
export type Piece = {
  names: string[]; // material, mesh, and the node it is in
  skin: boolean;
  on: string; // the human bone that holds most of it
  bones: Amounts; // how much of it each bone holds, in m²
  low: Vec; // its box: x is her left, y up, z to the front
  high: Vec;
  area: number;
  colours: Amounts; // how much of it is in each colour, in m²
};

/** All of a figure. */
export type Pieces = {
  pieces: Piece[];
  joint: Record<string, Vec>; // where each human bone begins
  moves: Record<string, number>; // how far a shape of the face moves it, in m
};

/** Whether a piece with these names is her skin. */
export const isSkin = (names: string[]): boolean =>
  /skin|皮肤|肌/i.test(names[0]) || /(^|[^a-z])body([^a-z]|$)/i.test(names[0]);

/** A box around something, by its lowest and its highest corner. */
export type Box = { low: Vec; high: Vec };
/** Its longest side. */
export const longest = (p: Box): number =>
  Math.max(...p.high.map((h, k) => h - p.low[k]));
/** From its middle to its sides. */
export const halfOf = (p: Box): Vec => vec((k) => (p.high[k] - p.low[k]) / 2);
/** The point in the middle of it. */
export const middleOf = (p: Box): Vec => vec((k) => (p.low[k] + p.high[k]) / 2);
/** The box around all of them. */
export const around = (all: Box[]): Box => ({
  low: vec((k) => Math.min(...all.map((p) => p.low[k]))),
  high: vec((k) => Math.max(...all.map((p) => p.high[k]))),
});

/** Several amounts in one. */
export function sumOf(all: Amounts[]): Amounts {
  const sum: Amounts = {};
  for (const one of all)
    for (const [k, v] of Object.entries(one)) sum[k] = (sum[k] ?? 0) + v;
  return sum;
}
/** The names and amounts, the largest first. */
export const largestFirst = (r: Amounts): [string, number][] =>
  Object.entries(r).sort((a, b) => b[1] - a[1]);
