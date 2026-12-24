// What her body is made of, for all who move it: her parts with their weight, the
// mechanics they go by, and the spots she can touch the floor with. How she means to
// be is in aim.ts.
import {
  weigh,
  type Figure,
  type Flat,
  type Weight,
} from "../../figure/index.ts";
import { add, times, turned, zero, type Vec } from "../../maths/index.ts";
import { type Tree, createTree } from "../mechanics/index.ts";
import { type Spot, spotsOf } from "./spots.ts";

export const heavy = 9.81; // how fast what falls gets faster, metres a second squared

export type Body = Weight & {
  readonly figure: Figure;
  readonly n: number; // how many parts
  readonly tree: Tree; // how they are now
  readonly spots: readonly Spot[];
  partOf(name: string): number; // the number of the part with that name
  spotAt(j: number): Vec; // where spot j is now,
  flatAt(j: number): Flat; // and seen from above
  mean(v: readonly Vec[]): Vec; // the mean of all parts, by their weight
};

/** Seconds since she began. flesh.ts lets it run. */
export type Clock = { time: number };

// Her body at rest, from her measures.
export function createBody(figure: Figure): Body {
  const weighed = weigh(figure);
  const { names, number, parts, weight } = weighed;
  const tree = createTree(parts);
  const partOf = (name: string): number => {
    const part = number.get(name);
    if (part === undefined) throw new Error(`she has no ${name}`);
    return part;
  };
  const spots = spotsOf(figure, weighed, partOf);
  const spotAt = (j: number): Vec => {
    const { part, at } = spots[j];
    return add(tree.placeOf(part), turned(tree.turnOf(part), at));
  };
  return {
    ...weighed,
    ...{ figure, n: names.length, tree, spots, partOf, spotAt },
    flatAt(j) {
      const [x, , z] = spotAt(j);
      return [x, z];
    },
    mean: (v) =>
      times(
        v.reduce((sum, x, i) => add(sum, times(x, parts[i].mass)), zero),
        1 / weight,
      ),
  };
}

// Whether a part is one of a leg. The others are her trunk and what hangs on it.
export const legged = (name: string): boolean => /Leg|Foot|Toe/.test(name);
