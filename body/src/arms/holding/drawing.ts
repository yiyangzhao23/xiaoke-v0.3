// A drawing that she makes: how far her pen is, and what her hands and her eyes do for
// it. Where the board is meanwhile: board.ts. The strokes themselves: ../../items/.
import type { Eyes, Hand } from "../../score/index.ts";
import { even, type Cue } from "../../timing/index.ts";
import { createPen } from "../../items/index.ts";
import type { Vec } from "../../maths/index.ts";
import type { Arm } from "../arm/index.ts";
import { page, type Poses } from "./poses.ts";

// A drawing as far as it is written, and whether more of it is coming.
export type Drawn = { svg: string; more: boolean };
type Does = "props" | "shows" | "aside" | "writes";

export type Drawing = {
  // What she is to draw from now on. Gives whether a new drawing begins.
  take: (next: Cue<Drawn> | undefined) => boolean;
  step: (t: number, dt: number, writes: Arm) => void; // the pen goes on, if it is there
  on: () => boolean; // there is a drawing, on its way or shown
  draws: () => boolean;
  shown: () => boolean; // it is all there, and she shows it
  // What a hand does for it, and whether a cue is that, or any of them.
  cue: (does: Does) => Cue<Hand> | undefined;
  is: (cue: Cue<Hand> | undefined, does?: Does) => boolean;
  at: () => Vec; // where the pen is on the page
  page: () => { svg: string; long: number };
  // While she draws she looks at her pen; when no stroke comes she looks up.
  eyes: () => Cue<Eyes>;
};

const waitsFor = 20; // seconds that she waits for a stroke that was to come
const watches = { feel: even, id: -1, from: 0, until: Infinity };
const eyes: Record<"pen" | "away", Cue<Eyes>> = {
  pen: { ...watches, value: { to: "hand", turn: 0, up: 0 } },
  away: { ...watches, value: { turn: 14, up: 16 } },
};

// Her drawings, one after the other, with her hands in these poses.
export function createDrawing(poses: Poses): Drawing {
  let drawing: Cue<Drawn> | undefined;
  let cues: Record<Does, Cue<Hand>> | undefined; // there while she has a drawing
  let written = "";
  let done = false; // it is all there
  let pen = createPen(page.size);
  return {
    take(next) {
      const begins = next !== drawing && !!next;
      if (next !== drawing) {
        drawing = next;
        cues = undefined;
      }
      if (begins) {
        pen = createPen(page.size);
        [written, done] = ["", false];
        const cue = (value: Hand) => ({ ...next, id: -1, value });
        cues = {
          ...{ props: cue(poses.props), writes: cue(poses.writes) },
          ...{ shows: cue(poses.shows), aside: cue(poses.aside) },
        };
      }
      if (drawing && drawing.value.svg !== written)
        pen.grows((written = drawing.value.svg));
      return begins;
    },
    step(t, dt, writes) {
      if (!drawing || done) return;
      const { more } = drawing.value;
      const there = writes.path.arrived(t) > 0.95 && writes.miss < 0.02;
      if (writes.cue === cues?.writes && there) pen.step(dt, more);
      done = pen.through() && (!more || pen.waits() > waitsFor);
    },
    on: () => !!drawing,
    draws: () => !!drawing && !done,
    shown: () => !!drawing && done,
    cue: (does) => cues?.[does],
    is: (cue, does) =>
      !!cue &&
      !!cues &&
      (does ? cues[does] === cue : Object.values(cues).includes(cue)),
    at: () => pen.at(),
    page: () => ({ svg: written, long: pen.long() }),
    eyes: () => eyes[pen.waits() > 1.2 ? "away" : "pen"],
  };
}

// How long it is from the line until the drawing is turned round, in seconds.
export function drawsFor(svg: string): number {
  const pen = createPen(page.size);
  pen.grows(svg);
  return 1.6 + pen.lasts() + 2;
}
