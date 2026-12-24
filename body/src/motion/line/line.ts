// Giving her a line: it is read, her mood and what she shows are taken from it, and
// its steps are laid on the clock (lay.ts, times.ts). What comes of it in a frame is
// in ../frame.ts.
import type { Reading, Score } from "../../score/index.ts";
import { over, read, wholeOf } from "../../language/index.ts";
import type { Worn } from "../../wears/index.ts";
import type { Asks, Parts } from "../her/index.ts";
import { createGrows } from "./grows.ts";
import { createLay } from "./lay.ts";
import { createTimes } from "./times.ts";

// The number of a line, how long it takes, and what of it was not understood.
export type Played = { id: number; seconds: number; ignored: string[] };
export type Lines = {
  // At is when it begins, now if nothing is said; lasts is how long at least.
  play: (input: unknown, when?: { at?: number; lasts?: number }) => Played;
  // A drawing that is still being written, and whether more is coming.
  grows: (input: unknown, more: boolean) => void;
  // For how many seconds a line would keep her busy, before another one.
  takes: (input: unknown, next?: unknown) => number;
};

// The lines that one body is given, with the things she has on her.
export function createLines(parts: Parts, asks: Asks, things: Worn[]): Lines {
  const { life, ground, posture, face, hands } = parts;
  const times = createTimes(parts);
  const lay = createLay(parts, asks, times);
  let ids = 0;
  let struck: Score = {}; // the pose she has, or had last
  const reads = (input: unknown): Reading => read(input, struck, things);

  function feels(mood: Score) {
    life.mood = mood;
    // Every part of her that is free takes up the mood in the next frame.
    posture.refresh();
    face.refresh();
    hands.refresh();
  }
  // Where the line says that she faces, or what of it is to be seen.
  function faces(pose: Score, id: number, at: number) {
    const { go, view, left, right, draw } = pose;
    if (go?.turn || go?.face !== undefined || view?.side !== undefined)
      asks.faced = id;
    // What is made to be seen she shows with her face to the viewer.
    const signs = [left, right].map((h) => h?.fingers);
    if (!go && (draw || signs.some((f) => f?.sign || f?.meets)))
      ground.show(at);
  }
  function play(
    input: unknown,
    { at = parts.now, lasts }: { at?: number; lasts?: number } = {},
  ): Played {
    const said = reads(input);
    const pose = wholeOf(said.steps);
    // A look or a word in between does not change what she struck.
    struck =
      pose.left || pose.right || pose.body ? { ...pose } : over(struck, pose);
    delete struck.go;
    delete struck.feet;
    delete struck.draw;
    const id = ++ids;
    if (said.mood) feels(said.mood);
    faces(pose, id, at);
    // First when each step begins and how long it takes, then the parts, which
    // stay until they are written again.
    const base = times.laid(said.steps, at);
    const final = base.at(-1);
    let end = final?.until ?? at;
    if (lasts !== undefined && said.steps.at(-1)?.seconds === undefined) {
      end = Math.max(end, at + lasts + 0.15);
      if (final) final.until = end;
    }
    const count = lay(base, { id, onBeat: said.onBeat, end });
    if (count) asks.begin(id, count, said.says);
    if (said.ignored.length)
      asks.report({
        id,
        what: "cannot",
        why: `her body did not understand: ${said.ignored.join(", ")}`,
      });
    return { id, seconds: end - at, ignored: said.ignored };
  }

  return {
    play,
    grows: createGrows(asks, reads, play),
    takes: (input, next) =>
      times.busy(reads(input), next === undefined ? undefined : reads(next)),
  };
}
