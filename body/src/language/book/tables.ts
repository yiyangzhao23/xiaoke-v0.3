// Her words by every name they have, for look.ts. What is in them is in data.ts.
import { plain } from "../text/index.ts";
import {
  at,
  body,
  eyes,
  face,
  facing as ways,
  feel,
  feet,
  fingers,
  head,
  moods,
  move,
  views,
} from "./data.ts";
import type { LineWord, Named } from "./kinds.ts";

// The words of one part of her, by each of their names without capitals and spaces.
export type Table<W extends Named> = Map<string, W>;

// Finds an entry by its own name first, and only then by another's.
export function tableOf<W extends Named>(entries: Record<string, W>): Table<W> {
  const index: Table<W> = new Map();
  const all = Object.entries(entries);
  for (const [name, entry] of all) index.set(plain(name), entry);
  for (const [, entry] of all)
    for (const word of [...(entry.also ?? []), entry.zh ?? ""])
      if (plain(word) && !index.has(plain(word))) index.set(plain(word), entry);
  return index;
}

// One table for each part of a line. `moves` is filled in learnt.ts.
const moves: Table<LineWord> = new Map();
export const words = {
  fingers: tableOf(fingers),
  at: tableOf(at),
  move: tableOf(move),
  head: tableOf(head),
  eyes: tableOf(eyes),
  face: tableOf(face),
  body: tableOf(body),
  feet: tableOf(feet),
  feel: tableOf(feel),
  moves,
  moods: tableOf<LineWord>(moods),
};
export const facing = tableOf(ways);
export const view = tableOf(views);
