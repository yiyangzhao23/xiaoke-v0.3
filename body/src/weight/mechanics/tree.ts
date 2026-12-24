// A body as weight: parts that hang on each other by joints which turn freely.
// Nothing of her is in here, only mechanics.
//
// It is worked out along the tree, from the ends inwards and out again, so a
// joint can never come apart, and twice as many parts cost twice as much.
//
// In a step it goes on for half of it as it is, there everything that acts is
// worked out, and with its new speed it goes on for the other half. What it takes
// to go round in circles is worked out with the speed in the middle of the step,
// so that nothing is won or lost by it.
import type { Part } from "../../figure/index.ts";
import { vec, type Quat, type Vec } from "../../maths/index.ts";
import { type Acts, createActs } from "./acts.ts";
import { type Holds, holdsOf } from "./energy.ts";
import { createInertia } from "./inertia.ts";
import { createInwards } from "./inwards.ts";
import { createOutwards } from "./outwards.ts";
import { type Places, createPlaces } from "./place.ts";
import { type State, createState, read } from "./state.ts";

// What others may read and set of its numbers. How they lie is said in state.ts.
type Open =
  | "n"
  | "parent"
  | "turn"
  | "spin"
  | "at"
  | "speed"
  | "R"
  | "rush"
  | "gives"
  | "bent";
export type Tree = Pick<State, Open> &
  Pick<Places, "place"> &
  Omit<Acts, "clear"> & {
    begin(h: number): void; // before anything pulls, for a step of h seconds
    go(): void; // lets it all act, and ends the step
    turnOf(i: number): Quat;
    placeOf(i: number): Vec; // its joint
    midOf(i: number): Vec; // from its joint to its middle of weight
    speedOf(i: number): Vec;
    spinOf(i: number): Vec;
    // Where the middle of all its weight is, and how fast that goes.
    whole(): { at: Vec; goes: Vec };
    holds(): Holds; // for checks
  };

// One that hangs together as its parts say, at rest.
export function createTree(parts: readonly Part[]): Tree {
  const state = createState(parts);
  const { n, parent, mass, mid, turn, spin, at, speed, round, rush } = state;
  const { place, drift } = createPlaces(state);
  const { alone, rounds } = createInertia(state);
  const { clear, bend, wring, pull } = createActs(state);
  const { gather } = createInwards(state);
  const { move } = createOutwards(state);

  let lasts = 0; // seconds, this step
  function begin(h: number) {
    lasts = h;
    drift(h / 2);
    place();
    clear();
    alone();
  }
  function go() {
    const h = lasts;
    gather();
    // How it spins in the middle of the step is known only when it is worked out:
    // first as it is, and then once more.
    for (let time = 0; time < 2; time++) {
      for (let k = 0; k < 3 * n; k++)
        round[k] = spin[k] + (time ? (h / 2) * rush[2 * k - (k % 3)] : 0);
      rounds();
      move();
    }
    for (let k = 0; k < 3; k++) speed[k] += h * rush[3 + k];
    for (let k = 0; k < 3 * n; k++) spin[k] += h * rush[2 * k - (k % 3)];
    drift(h / 2);
  }

  function whole() {
    const [is, goes] = [
      [0, 0, 0],
      [0, 0, 0],
    ];
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const a = 3 * i;
      const m = mass[i];
      const [cx, cy, cz] = [mid[a], mid[a + 1], mid[a + 2]];
      const [ox, oy, oz] = [spin[a], spin[a + 1], spin[a + 2]];
      is[0] += m * (at[a] + cx);
      is[1] += m * (at[a + 1] + cy);
      is[2] += m * (at[a + 2] + cz);
      goes[0] += m * (speed[a] + oy * cz - oz * cy);
      goes[1] += m * (speed[a + 1] + oz * cx - ox * cz);
      goes[2] += m * (speed[a + 2] + ox * cy - oy * cx);
      sum += m;
    }
    const share = (v: number[]) => vec((k) => v[k] / sum);
    return { at: share(is), goes: share(goes) };
  }

  return {
    ...{ n, parent, turn, spin, at, speed, R: state.R },
    ...{ rush, gives: state.gives, bent: state.bent },
    ...{ place, begin, bend, wring, pull, go, whole },
    turnOf: (i) => [
      turn[4 * i],
      turn[4 * i + 1],
      turn[4 * i + 2],
      turn[4 * i + 3],
    ],
    placeOf: (i) => read(at, i),
    midOf: (i) => read(mid, i),
    speedOf: (i) => read(speed, i),
    spinOf: (i) => read(spin, i),
    holds() {
      place();
      return holdsOf(state);
    },
  };
}
