// Reads one line of her body language. Nothing makes a line void: what cannot be
// read is left out and named, and the rest counts. The way of a line: its text
// (text/loose.ts), its fields in order (line/fields.ts), its steps (line/steps.ts),
// and each part of her (hand/, parts/) with the words of the files in body/data
// (book/).
import { isObject } from "../json/index.ts";
import type { Reading, Score } from "../score/index.ts";
import type { Worn } from "../wears/index.ts";
import { look, words, type Note } from "./book/index.ts";
import { fieldOf, inOrder, scoreOf, stepsOf } from "./line/index.ts";
import { parse } from "./text/index.ts";

// What a line means. Base is the pose she has or had last, for "now"; things are
// what she wears, which a hand can touch by name.
export function read(
  input: unknown,
  base: Score = {},
  things?: Worn[],
): Reading {
  const did = new Set<string>();
  const note: Note = { ignored: [], feel: {}, things, did };
  const line = typeof input === "string" ? parse(input) : input;
  if (!isObject(line))
    return { steps: [], onBeat: false, ignored: ["the whole line"], says: "" };
  const steps = stepsOf(line, { note, depth: 0, base }).filter(
    (s) => Object.keys(s.score).length || s.seconds || s.tracks?.length,
  );
  const mood = Object.entries(line).find(([name]) => fieldOf(name) === "mood");
  return {
    steps,
    onBeat: "bpm" in line || !!note.onBeat,
    mood: mood && moodOf(mood[1], note),
    ignored: [...new Set(note.ignored)],
    says: [...did].join("、"),
  };
}
// A mood by its name, or written as a line; null is none.
function moodOf(value: unknown, note: Note): Score | undefined {
  if (value === null) return {};
  const line =
    typeof value === "string"
      ? look(value, words.moods, "mood", note).at(-1)?.entry
      : value;
  return isObject(line) ? scoreOf(inOrder(line, note), note) : undefined;
}
