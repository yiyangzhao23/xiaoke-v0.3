// Turns a line into steps, one after the other: its own words, the movements it calls
// by name (movements.ts), its lists (tracks.ts) and what comes after it ("then").
// How long all of it lasts is worked out in lengths.ts.
import { clamp } from "../../maths/index.ts";
import type { Score, Step } from "../../score/index.ts";
import { isObject } from "../../json/index.ts";
import type { Note } from "../book/index.ts";
import { number } from "../text/index.ts";
import { inOrder, type Line } from "./fields.ts";
import { listsOf } from "./items.ts";
import { over } from "./layers.ts";
import { again, roundAndRound, spread } from "./lengths.ts";
import { movements } from "./movements.ts";
import { cover } from "./parts-of.ts";
import { scoreOf } from "./score-of.ts";
import { besideSteps, trackOf } from "./tracks.ts";

// Where in a line the reading is.
export type Moment = {
  note: Note;
  beat?: number; // seconds, if there is one
  depth: number; // 0 for the line itself, more for a line inside it
  base: Score; // what she does just before
};
// This function, for the files that read a line inside the line.
export type ReadSteps = (line: Line, at: Moment) => Step[];

const deepest = 3;

// The steps of a line. What is found out beside them goes to the note.
export function stepsOf(raw: Line, { note, depth, ...before }: Moment): Step[] {
  const line = inOrder(raw, note);
  const lists = depth < deepest ? listsOf(line) : [];
  const own = scoreOf(line, note, before.base);
  const bpm = number(line.bpm);
  const beat = bpm ? 60 / clamp(bpm, 30, 240) : before.beat;
  if (bpm) note.onBeat = true;
  const now: Moment = { note, beat, depth, base: before.base };

  const does = typeof line.do === "string" ? line.do : "";
  const called = movements(does, now, depth < deepest ? stepsOf : undefined);
  // A manner named with the movement ("slow wave") counts too.
  if (Object.keys(note.feel).length) own.feel = { ...note.feel, ...own.feel };
  note.feel = {};
  let steps: Step[] = called.length
    ? called.map((s, i) => cover(s, own, i > 0))
    : [{ score: own }];
  const tracks = lists.map((list) => trackOf(list, now, stepsOf));

  const then = Array.isArray(line.then) ? line.then : undefined;
  const lasts = number(line.for) ?? (then ? undefined : number(line.lasts));
  if (tracks.length && !then) {
    // It has a length of its own, in besideSteps.
  } else if (lasts !== undefined)
    steps = spread(steps, clamp(lasts * (beat ?? 1), 0.1, 60));
  else if (then && steps.length === 1 && onlyManner(steps[0].score))
    // Only the manner of what follows: it takes no time of its own.
    steps[0].seconds = 0;
  else if (beat && depth === 0 && steps.length === 1) steps[0].seconds ??= beat;

  if (then && depth < deepest) steps.push(...comingAfter(steps, then, now));

  // A length for the whole: it goes round until that is over.
  const whole = number(line.lasts);
  if (tracks.length) {
    const one = besideSteps(steps, tracks, !!then);
    const beats = then ? undefined : number(line.for);
    one.seconds =
      whole !== undefined
        ? clamp(whole, 0.5, 60)
        : beats !== undefined
          ? clamp(beats * (beat ?? 1), 0.1, 60)
          : undefined;
    return again([one], line.repeat);
  }
  if (steps.length === 1) return steps;
  return whole !== undefined
    ? roundAndRound(steps, clamp(whole, 0.5, 60))
    : again(steps, line.repeat);
}
const onlyManner = (score: Score) =>
  !(["left", "right", "head", "body", "go", "draw"] as const).some(
    (n) => n in score,
  );

// The steps of "then": each begins from what was done before it, and with a beat it
// lasts one if it does not say how long.
function comingAfter(first: Step[], then: unknown[], at: Moment): Step[] {
  const all: Step[] = [];
  for (const next of then.slice(0, 64)) {
    if (!isObject(next) && typeof next !== "string") continue;
    const more = stepsOf(isObject(next) ? next : { do: next }, {
      ...at,
      depth: at.depth + 1,
      base: [...first, ...all].reduce<Score>(
        (sum, s) => over(sum, s.score),
        {},
      ),
    });
    for (const s of more) if (at.beat) s.seconds ??= at.beat;
    all.push(...more);
  }
  return all;
}
