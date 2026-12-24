// What can be said by name alone, as in {"do":"wave"}: the movements she has
// practised, those she has learnt since, and what one part of her does, so that
// "nod" and "shrug" are understood here too.
import { moods as allMoods, moves } from "./data.ts";
import type { LineWord } from "./kinds.ts";
import { tableOf, words, type Table } from "./tables.ts";

// The ones that are whole lines, and everything that can be done, by name.
export const practisedOnes = new Set<object>();
export const doing: Table<LineWord> = new Map();

// What she has learnt since: each a line, by its name.
export type Learnt = Record<string, LineWord>;
// Takes in what she has learnt, in the place of what she was told the last time.
// Each time it is told whole.
export function learn(learnt: Learnt): void {
  const all = tableOf({ ...moves, ...learnt });
  words.moves.clear();
  practisedOnes.clear();
  doing.clear();
  // A name she has learnt comes before another name of what she had.
  for (const [word, entry] of [...all, ...tableOf(learnt)]) {
    words.moves.set(word, entry);
    practisedOnes.add(entry);
    doing.set(word, entry);
  }
  for (const [word, entry] of words.body)
    if (entry.go && !doing.has(word)) doing.set(word, { body: word });
  for (const part of ["head", "body", "face", "eyes"] as const)
    for (const [word] of words[part])
      if (!doing.has(word)) doing.set(word, { [part]: word });
}
learn({});

// The names in her book, for a page that shows them.
export type Title = { name: string; zh: string };
const titles = (entries: Record<string, { zh: string }>): Title[] =>
  Object.entries(entries).map(([name, { zh }]) => ({ name, zh }));
export const book = titles(moves);
export const moods = titles(allMoods);
