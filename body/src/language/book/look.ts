// Finds the words in a piece of text such as "tilt left 0.5, nod x3": which entries
// of a table they are, how much, how often and to which side. What is no word is
// kept in the note, to be said back to her.
import { isObject } from "../../json/index.ts";
import type { Feel, Side } from "../../score/index.ts";
import type { Worn } from "../../wears/index.ts";
import { plain } from "../text/index.ts";
import type { Named } from "./kinds.ts";
import { doing, practisedOnes } from "./learnt.ts";
import { knobs } from "./limits.ts";
import { words, type Table } from "./tables.ts";

// What is found out beside the words themselves while a line is read.
export type Note = {
  onBeat?: boolean; // it is counted in beats
  ignored: string[]; // what was not understood
  feel: Partial<Feel>; // how it is done, said in the middle of what is done
  things?: Worn[]; // what she wears
  did?: Set<string>; // the Chinese names of her movements
};

type Count = {
  amount: number;
  given: boolean; // the amount was written
  times?: number;
  side?: Side;
};
export type Found<W extends Named> = Count & { entry: W };

// The words of `text` that are in `index`. `where` names the part in what is said
// back; `plainSide` is the word that "left" alone means.
export function look<W extends Named>(
  text: string,
  index: Table<W>,
  where: string,
  note: Note,
  plainSide?: string,
): Found<W>[] {
  const found = text
    .split(/[,;，、；]|\band\b|\bthen\b/)
    .flatMap((piece) => wordsIn(piece, index, where, note, plainSide));
  for (const { entry } of found)
    if (isSame(index, words.move) || isMovement(entry))
      note.did?.add((entry.zh ?? "").split("，")[0]);
  return found;
}
const isSame = (a: unknown, b: unknown) => a === b;
// How she holds herself is seen on her; a movement is over soon, and is told.
function isMovement(entry: Named & { move?: unknown; go?: unknown }): boolean {
  const { move, go } = entry;
  return (
    practisedOnes.has(entry) ||
    isObject(move) ||
    // Which way she faces is seen on her.
    (isObject(go) && go.face === undefined)
  );
}

// "nod x3 0.5": the numbers of a piece, and what is left of it without them.
function countIn(piece: string): { count: Count; rest: string } {
  const count: Count = { amount: 1, given: false };
  const rest = ` ${piece} `
    // "nodx2" and "slump0.5" are "nod x2" and "slump 0.5".
    .replace(/(\d)\s*(°|度|deg(rees)?\b)/gi, "$1 ")
    .replace(/([a-z]{2}|[一-鿿])([x×*]\s*\d+|\d*\.?\d+)(?=\s)/gi, "$1 $2")
    .replace(
      /\s(?:[x×*]\s*(\d+)|(\d+)\s*(?:x|times|次|下))(?=\s)/i,
      (_, a, b) => {
        count.times = Number(a ?? b);
        return " ";
      },
    )
    .replace(/\s([-+]?(?:\d*\.\d+|\d+%?))(?=\s)/, (_, n: string) => {
      count.given = true;
      count.amount = n.endsWith("%") ? parseFloat(n) / 100 : Number(n);
      return " ";
    });
  return { count, rest };
}

function wordsIn<W extends Named>(
  piece: string,
  index: Table<W>,
  where: string,
  note: Note,
  plainSide?: string,
): Found<W>[] {
  const { count, rest } = countIn(piece);
  // A name that is a number is a name: a hand's "2" is what it counts.
  const own = index.get(plain(piece));
  if (own) return [{ ...count, entry: own, amount: 1, given: false }];
  const whole = index.get(plain(rest));
  if (whole) return [{ ...count, entry: whole }];
  const without = rest.replace(/\s(left|right)(?=\s)/i, (_, s: string) => {
    count.side = s.toLowerCase() === "left" ? "left" : "right";
    return " ";
  });
  const sided =
    index.get(plain(without)) ??
    (count.side && !plain(without) && plainSide
      ? index.get(plainSide)
      : undefined);
  if (sided) return [{ ...count, entry: sided }];

  const { known, lost } = oneByOne(without, index, note);
  if (!lost.length) return known.map((entry) => ({ ...count, entry }));
  // "sit down" is not "down": half a movement is another movement.
  const half =
    isSame(index, doing) && !known.some((entry) => practisedOnes.has(entry));
  note.ignored.push(`${where} "${half ? piece.trim() : lost.join(" ")}"`);
  return half ? [] : known.map((entry) => ({ ...count, entry }));
}
// Word by word. Those that belong to how it is done ("slow wave") go to the
// note's feel.
function oneByOne<W extends Named>(text: string, index: Table<W>, note: Note) {
  const known: W[] = [];
  const lost: string[] = [];
  const each = text
    .split(/[\s_-]+/)
    .filter((w) => plain(w) && !/^(to|from|the|a|your|my|her)$/i.test(w));
  for (let i = 0; i < each.length; i++) {
    // Two words that are one name come first: "turn away from you".
    const both = index.get(plain(each[i] + (each[i + 1] ?? "")));
    const word = each[i];
    const own = both ?? index.get(plain(word));
    if (both && each[i + 1]) i++;
    const manner = words.feel.get(plain(word));
    if (own) known.push(own);
    else if (manner) Object.assign(note.feel, knobs(manner));
    else lost.push(word.trim());
  }
  return { known, lost };
}

// How it is done: numbers, or words such as "slow, firm".
export function readFeel(value: unknown, note: Note): Partial<Feel> {
  if (isObject(value)) return knobs(value);
  const feel: Partial<Feel> = {};
  if (typeof value === "string")
    for (const w of look(value, words.feel, "feel", note))
      Object.assign(feel, knobs(w.entry));
  return feel;
}
