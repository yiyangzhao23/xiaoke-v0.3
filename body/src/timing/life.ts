// What all parts of her share: chance, her mood, the knobs that somebody turns to
// try her out, and whether she speaks or listens. motion sets it, every part reads it.
import { chance } from "../maths/index.ts";
import type { Feel, Score } from "../score/index.ts";
import { even, under } from "./feel.ts";

export type Life = {
  readonly random: () => number; // 0 to 1
  mood: Score;
  knobs: Feel;
  level: number; // how loud she speaks at the moment
  listening: boolean;
  // How she goes: her weight from the left foot, -1, to the right one, and how
  // much of her goes along, 0 when she stands and 1 in a dance.
  steps: number;
  along: number;
  clock: number; // for the small unrest of every part
  // What a feeling of a line comes to, on top of her mood and the knobs.
  readonly feelOf: (own?: Partial<Feel>) => Feel;
};

// She stands, at ease and silent. The seed decides all her small chances.
export function createLife(seed: number): Life {
  const life: Life = {
    random: chance(seed),
    mood: {},
    knobs: even,
    level: 0,
    listening: false,
    steps: 0,
    along: 0,
    clock: 0,
    feelOf: (own) => under(under(life.knobs, life.mood.feel ?? {}), own ?? {}),
  };
  return life;
}
