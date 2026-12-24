// What a line calls by name, as in {"do":"wave left, nod x3"}: practised movements
// and single words of one part of her, as steps.
import { other, type Side, type Step } from "../../score/index.ts";
import {
  doing,
  look,
  practisedOnes,
  type Found,
  type LineWord,
  type Note,
} from "../book/index.ts";
import { present } from "../text/index.ts";
import { mirrored } from "./layers.ts";
import { cover } from "./parts-of.ts";
import type { Moment, ReadSteps } from "./steps.ts";

// No steps if nothing is called. Without readSteps the line is too deep inside others
// for that.
export function movements(
  does: string,
  at: Moment,
  readSteps?: ReadSteps,
): Step[] {
  let steps: Step[] = present.test(does) ? [{ score: at.base }] : [];
  if (!readSteps) return steps;
  const names = does.replace(present, " ");
  for (const word of look(names, doing, "movement", at.note)) {
    const own = movement(word, at, readSteps);
    // Two at once: the later one on top of the earlier.
    steps = steps.length
      ? steps.map((s, i) => ({
          ...cover(s, own[0].score, i > 0),
          tracks: beside(s.tracks, i ? undefined : own[0].tracks),
        }))
      : own;
  }
  return steps;
}
const beside = (a?: Step[][], b?: Step[][]) =>
  a || b ? [...(a ?? []), ...(b ?? [])] : undefined;

function movement(
  word: Found<LineWord>,
  at: Moment,
  readSteps: ReadSteps,
): Step[] {
  const { entry, side, given, amount, times } = word;
  // "nod x3" and "turn 360" keep their numbers.
  const said = [side, given && amount, times && `x${times}`].filter(Boolean);
  const inner: Note = { ignored: [], feel: {} };
  const line = practisedOnes.has(entry)
    ? entry
    : Object.fromEntries(
        Object.entries(entry).map(([part, name]) => [
          part,
          [name, ...said].join(" "),
        ]),
      );
  const steps = readSteps(line, { ...at, note: inner, depth: at.depth + 1 });
  at.note.onBeat ||= inner.onBeat;
  // A wave of her left hand, if it is said so and is written for the right one.
  return side && onlyHand(steps) === other[side] ? turnedRound(steps) : steps;
}

const turnedRound = (steps: Step[]): Step[] =>
  steps.map((s) => ({
    ...s,
    score: mirrored(s.score),
    tracks: s.tracks?.map(turnedRound),
  }));
// The hand that does something in these steps, if the other one does nothing.
function onlyHand(all: Step[]): Side | undefined {
  const steps = [...all, ...all.flatMap((s) => s.tracks ?? []).flat()];
  const uses = (side: Side) =>
    steps.some((s) => s.score[side]?.move || s.score[side]?.fingers);
  const right = uses("right");
  if (right === uses("left")) return undefined;
  return right ? "right" : "left";
}
