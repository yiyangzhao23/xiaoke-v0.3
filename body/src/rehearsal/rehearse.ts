// Practising: the same body without a picture and faster than time. A line goes in,
// and out comes what her body made of it, in words, beat by beat: how she stands
// then, and what went wrong until then. It is for a mind that wants to do better,
// so it says how much and where, and says nothing where nothing is wrong.
import type { Figure } from "../figure/index.ts";
import type { Vec } from "../maths/index.ts";
import { createMotion } from "../motion/index.ts";
import type { Worn } from "../wears/index.ts";
import { watchBeat } from "./beat.ts";
import { createFaults } from "./faults.ts";
import { standAt, type Moment } from "./look.ts";
import { bonesIn } from "./skeleton.ts";
import { describeStance } from "./stance/index.ts";

export type Rehearsal = {
  seconds: number; // how long it takes her
  beats: Beat[];
  cannot: string[]; // what she did not understand, or could not do at all
};
export type Beat = {
  from: number; // seconds after the line begins
  to: number;
  stands: string; // the line about herself at the end of it
  moves: string[]; // how far parts of her went to and fro in it
  faults: string[];
};

const rate = 60; // frames a second, as on the page
const most = 60; // seconds that are looked at
const settling = 0.6; // she stands for so long before she begins
// A pose on a beat is there this long after the line has begun.
const ahead = 0.5;
// Without a beat she is looked at so often, in seconds.
const glance = 0.5;

/** What becomes of a line. player is where somebody looks from. */
export function rehearse(
  figure: Figure,
  line: unknown,
  {
    things = [],
    seed = 1,
    player = [0, 1.35, 3],
  }: { things?: Worn[]; seed?: number; player?: Vec } = {},
): Rehearsal {
  const motion = createMotion(figure, seed, things);
  const faults = createFaults(figure, motion);
  const step = 1 / rate;
  let t = 0;
  const one = (): Moment => {
    const frame = motion.frame((t += step));
    const now = bonesIn(figure, frame);
    return { frame, now, wrong: faults(frame, now, step) };
  };
  while (t < settling) one();
  const begun = t;
  const played = motion.play(line);
  const seconds = Math.min(most, played.seconds);
  const bpm = Number((line as { bpm?: unknown } | null)?.bpm);
  const beat = bpm > 0 ? Math.max(0.2, 60 / bpm) : undefined;

  const beats: Beat[] = [];
  const cannot: string[] = [];
  const hear = () => {
    for (const { what, why } of motion.reports())
      if (what === "cannot" && why && !cannot.includes(why)) cannot.push(why);
  };
  one(); // a line that says nothing to her has no beats, but is told of
  hear();
  for (let from = 0; from < seconds - step / 2; ) {
    const first = beat !== undefined && !beats.length;
    const to = Math.min(seconds, from + (first ? ahead : (beat ?? glance)));
    const watch = watchBeat();
    let last = one();
    for (;;) {
      watch.see(last);
      if (t - begun >= to - step / 2) break;
      last = one();
    }
    hear();
    beats.push({
      ...{ from, to },
      stands: describeStance(standAt(last, { figure, motion, player })),
      moves: watch.moves(),
      faults: watch.faults(),
    });
    from = to;
  }
  return { seconds, beats, cannot };
}

/** The same for a mind to read: what stays as it was is not said again. */
export function rehearsed({ seconds, beats, cannot }: Rehearsal): string {
  const at = (s: number) => `${Math.round(10 * s) / 10}`;
  const lines = [`一共${at(seconds)}秒。`];
  for (const why of cannot) lines.push(`做不了：${why}。`);
  let before = "";
  let from = 0;
  beats.forEach((b, i) => {
    const same = b.stands === before && !b.moves.length && !b.faults.length;
    if (same && i < beats.length - 1) return;
    const what = b.stands === before ? "还是那样" : b.stands;
    lines.push(
      `${at(same ? from : b.from)}到${at(b.to)}秒：${what}。${b.moves.length ? `动了：${b.moves.join("、")}。` : ""}${b.faults.map((f) => `错：${f}。`).join("")}`,
    );
    before = b.stands;
    from = b.to;
  });
  return lines.join("\n");
}
