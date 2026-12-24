// Every part of her can have a line of its own: a list, one item a beat, that
// begins again when it is through. Lists of different lengths go side by side.
import { clamp } from "../../maths/index.ts";
import type { Score, Step } from "../../score/index.ts";
import { overHand } from "../hand/index.ts";
import { itemsOf, type List } from "./items.ts";
import { partsOf, wholeOf, without } from "./parts-of.ts";
import type { Moment, ReadSteps } from "./steps.ts";

// A part that has nothing to do for a beat.
const free: Record<string, Score> = {
  head: { head: { set: {}, moves: [] } },
  eyes: { eyes: { turn: 0, up: 0 } },
  face: { face: { shapes: {}, presets: {}, lids: 0 } },
};

// The line of one part of her.
export function trackOf(
  { part, items }: List,
  at: Moment,
  readSteps: ReadSteps,
): Step[] {
  const { beat } = at;
  const track: Step[] = [];
  for (const { value, beats, goesOn } of itemsOf(items)) {
    const seconds =
      beat || beats !== undefined
        ? clamp((beats ?? 1) * (beat ?? 1), 0.05, 60)
        : undefined;
    const before = track.at(-1);
    if (goesOn && before) {
      if (seconds) before.seconds = (before.seconds ?? 1) + seconds;
      continue;
    }
    const steps: Step[] = goesOn
      ? [{ score: {} }]
      : value === null && free[part]
        ? [{ score: free[part] }]
        : readSteps(
            { [part]: value },
            { ...at, depth: at.depth + 1, base: wholeOf(track, at.base) },
          );
    const long = steps.reduce((sum, s) => sum + (s.seconds ?? 1), 0);
    for (const s of steps)
      track.push({
        ...s,
        seconds: seconds ? (seconds * (s.seconds ?? 1)) / long : s.seconds,
      });
  }
  return track;
}

// The steps of a line and its tracks as one step. Poses one after the other ("then")
// are one more track beside the others.
export function besideSteps(
  steps: Step[],
  tracks: Step[][],
  poses: boolean,
): Step {
  // What is said once of a hand holds for all of its line: its shape, or
  // where it is.
  if (!poses)
    for (const step of tracks.flat())
      for (const side of ["left", "right"] as const) {
        const [under, over] = [steps[0].score[side], step.score[side]];
        if (under && over)
          step.score = { ...step.score, [side]: overHand(under, over) };
      }
  const [first, ...more] = without(steps, partsOf(tracks.flat()));
  return more.length
    ? { score: {}, tracks: [[first, ...more], ...tracks] }
    : { ...first, tracks: [...(first.tracks ?? []), ...tracks] };
}
