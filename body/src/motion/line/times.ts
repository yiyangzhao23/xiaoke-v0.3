// How long things take: a step of a line, going somewhere, getting up; when each
// step of a line begins; and for how long a line keeps her busy.
import { clamp } from "../../maths/index.ts";
import {
  sides,
  type Feel,
  type Move,
  type Reading,
  type Score,
  type Step,
} from "../../score/index.ts";
import { partsOf } from "../../language/index.ts";
import { lengthOf as moveLength } from "../../timing/index.ts";
import { onFeet } from "../../legs/index.ts";
import { drawsFor } from "../../arms/index.ts";
import { travels, type Parts } from "../her/index.ts";

// A step with its times, in seconds.
export type Laid = Step & { from: number; until: number };

export type Times = {
  // Steps with their times. With an end to it, they go round until then.
  laid: (steps: Step[], from: number, end?: number) => Laid[];
  // How long a line keeps her busy before she can go on with something else:
  // until she stands again, or is in the last pose of several. What she can
  // hold while she talks takes nothing. Next is a line that follows without a
  // word between: if it needs the same part of her, this one is done first.
  busy: (line: Reading, next?: Reading) => number;
};

// A movement that is as quick as its place on the beat.
export function fitted<T>(value: T, seconds: number, f: Feel): T {
  const quick = (move: Move) => ({
    ...move,
    rate: move.rate * clamp(moveLength(move, f) / seconds, 1, 2.5),
  });
  const { move, moves } = value as { move?: Move; moves?: Move[] };
  if (move) return { ...value, move: quick(move) };
  if (moves?.length) return { ...value, moves: moves.map(quick) };
  return value;
}
// How long until its movements are done, or a pose has been seen.
function moving(score: Score, f: Feel) {
  const { left, right, head, body } = score;
  const moves = [left?.move, right?.move, head?.moves, body?.moves]
    .flat()
    .filter((m) => m !== undefined);
  return Math.max(1.1 / f.speed, ...moves.map((m) => 0.3 + moveLength(m, f)));
}
// What of her some steps need: both hands are one, and so are her body and feet.
const needs = (steps: Step[]) =>
  new Set(
    [...partsOf(steps)].map((n) =>
      n === "left" || n === "right"
        ? "hands"
        : n === "go" || n === "feet"
          ? "body"
          : n,
    ),
  );

// The times of one body: they depend on her mood and on how she is at the moment.
export function createTimes({ life, legs, ground }: Parts): Times {
  const { feelOf } = life;
  const lengthOf = (step: Step, last: boolean): number =>
    step.seconds ??
    Math.max(
      natural(step.score, last),
      ...(step.tracks ?? []).map((track) =>
        track.reduce((sum, s) => sum + lengthOf(s, false), 0),
      ),
    );
  // How long a pose takes when nobody says so.
  function natural(score: Score, last: boolean) {
    const f = feelOf(score.feel);
    const pace = 1 / f.speed;
    let long = (score.feet ? 0.55 : 0.9) * pace;
    if (score.draw) long = drawsFor(score.draw);
    for (const side of sides) {
      const hand = score[side];
      if (!hand) continue;
      long = Math.max(
        long,
        hand.move
          ? 0.42 * pace + moveLength(hand.move, f) + 0.1
          : // A sign is held up to be looked at.
            (0.7 + (last && hand.fingers?.sign ? 2.9 : 1.5)) * pace,
      );
    }
    for (const pose of [score.head, score.body]) {
      if (!pose) continue;
      if (Object.keys(pose.set).length) long = Math.max(long, 1.7 * pace);
      for (const m of pose.moves)
        long = Math.max(long, moveLength(m, f) + 0.25);
    }
    if (score.face || score.eyes) long = Math.max(long, 1.8);
    return Math.max(long, going(score, f));
  }
  // How long her feet and knees need: up first if she goes anywhere, and down
  // when she is there.
  function going({ go, body }: Score, f: Feel) {
    const pace = 1 / f.speed ** 0.8;
    const leaves = go && travels(go);
    return (
      (leaves ? legs.lasts(onFeet) * pace : 0) +
      (go ? ground.going(go, f) : 0) +
      (body?.rests ? legs.lasts(body.rests) * pace : 0)
    );
  }

  function laid(steps: Step[], from: number, end?: number): Laid[] {
    const out: Laid[] = [];
    for (let i = 0; i < (end === undefined ? steps.length : 512); i++) {
      const step = steps[i % steps.length];
      const last = i === steps.length - 1;
      const until = from + lengthOf(step, last);
      const here = { ...step, from, until: Math.min(until, end ?? until) };
      out.push(here);
      from = until;
      // What there is no time left for she does not begin.
      const next = steps[(i + 1) % steps.length];
      if (end !== undefined && end - from < 0.4 * lengthOf(next, false)) {
        here.until = end;
        break;
      }
    }
    return out;
  }
  function busy({ steps, onBeat }: Reading, next?: Reading) {
    const theirs = needs(next?.steps ?? []);
    const first = [...needs(steps)].some((n) => theirs.has(n));
    return steps.reduce((sum, step, i) => {
      const { score, seconds, tracks } = step;
      if (i < steps.length - 1) return sum + lengthOf(step, false);
      const f = feelOf(score.feel);
      const way = going(score, f);
      // A dance is seen to its end.
      if (tracks?.length && (first || onBeat || seconds))
        return sum + lengthOf(step, true);
      if (first) return sum + Math.max(way, seconds ?? moving(score, f));
      return sum + (i ? Math.max(way, 0.5) : way);
    }, 0);
  }
  return { laid, busy };
}
