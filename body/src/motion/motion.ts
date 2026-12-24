// Her body. It is given lines of the body language and gives a whole pose for
// every frame. A line says what matters; everything it leaves out is worked
// out: which way the elbow goes, what the shoulders and the back do, how
// she breathes and blinks, and where her feet step when she turns or walks.
//
// Here the pieces are put together. A line is read and laid on the clock in line/;
// frame.ts asks every part of her what it does at a moment; types.ts says all that
// she can be asked.
//
// Nothing here knows a renderer. Lengths are in metres and every bone turns
// from the T pose. x is her left, y is up and z her front, from where she
// stands: the ground takes that to the place and the way she faces.
import type { Figure } from "../figure/index.ts";
import { even } from "../timing/index.ts";
import type { Worn } from "../wears/index.ts";
import { createCarry } from "./carry.ts";
import { createFrame } from "./frame.ts";
import { createHappens } from "./happens.ts";
import { createAsks, createParts } from "./her/index.ts";
import { createLines } from "./line/index.ts";
import { createSight } from "./seen.ts";
import { createTells } from "./tells.ts";
import type { Motion } from "./types.ts";

// Somebody of that figure, with those things on her. The same seed and the same
// lines at the same times give the same movements.
export function createMotion(
  figure: Figure,
  seed = 1,
  things: Worn[] = [],
): Motion {
  const asks = createAsks();
  const parts = createParts(figure, seed, (id, why) =>
    asks.report({ id, what: "cannot", why }),
  );
  const { life, view, ground, legs } = parts;
  const lines = createLines(parts, asks, things);
  const carry = createCarry(parts, asks);
  return {
    ...lines,
    mood: (input) => lines.play({ mood: input }),
    knobs: (own) => void (life.knobs = { ...even, ...own }),
    speak: (loudness) => void (life.level = loudness),
    listen: (on) => void (life.listening = on),
    stop: () => asks.stop(parts.now),
    frame: createFrame(parts, asks, carry, createSight(parts)),
    enter: ground.enter,
    ...createHappens(parts, asks, carry),
    ...{ is: legs.is, helped: legs.helped },
    watch: view.watch,
    stand: (close, atOnce = false) => view.stand(parts.now, close, atOnce),
    approach: (by) => view.approach(parts.now, by),
    turnView: view.turn,
    resetView: () => view.reset(parts.now),
    ...{ reports: asks.reports, doing: asks.doing },
    ...createTells(parts, things),
  };
}
