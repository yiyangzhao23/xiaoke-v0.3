// Which parts of her some steps use, and steps without some of these parts.
import type { Score, Step } from "../../score/index.ts";
import { over } from "./layers.ts";

const all = (steps: Step[]): Score[] =>
  steps.flatMap((s) => [s.score, ...(s.tracks ?? []).flatMap(all)]);
// Everything of her that these steps use, and the last thing each part does.
export const wholeOf = (steps: Step[], from: Score = {}): Score =>
  all(steps).reduce((sum, s) => over(sum, s), from);
// The names of the parts that they use.
export const partsOf = (steps: Step[]): Set<string> =>
  new Set(
    all(steps)
      .flatMap((s) => Object.keys(s))
      .filter((n) => n !== "feel"),
  );
// The steps without these parts: what is written later for a part covers its line.
export const without = (steps: Step[], parts: Set<string>): Step[] =>
  steps.map((s) => {
    const score: Score = Object.fromEntries(
      Object.entries(s.score).filter(([n]) => !parts.has(n)),
    );
    const tracks = s.tracks
      ?.map((track) => without(track, parts))
      .filter((track) => partsOf(track).size);
    return { ...s, score, tracks };
  });
// One score over a step: what it writes takes the place of a line of its own.
export const cover = (s: Step, top: Score, onlyWhatIsThere: boolean): Step => ({
  ...s,
  tracks: s.tracks && without([s], partsOf([{ score: top }]))[0].tracks,
  score: over(s.score, top, onlyWhatIsThere),
});
