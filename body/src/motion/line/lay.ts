// Lays the steps of a line on the clock: each part of a step goes into the channel of
// that part of her, from when until when, and other parts let go for it. How long a
// step takes is worked out in times.ts.
import { clamp } from "../../maths/index.ts";
import {
  other,
  sides,
  type Feel,
  type Pose,
  type Score,
} from "../../score/index.ts";
import type { Channel } from "../../timing/index.ts";
import { travels, type Asks, type Parts } from "../her/index.ts";
import { fitted, type Laid, type Times } from "./times.ts";
import { createWhichHand } from "./which-hand.ts";

// For how many seconds she stays as she was asked to be, and how long when
// she is down low.
const stays = 15;
const staysLow = 40;
const onHeels: Pose = {
  ...{ set: { rise: -2 }, moves: [] },
  rests: { left: "knee", right: "knee", seat: false },
};

// A line: its number, whether it goes by a beat, and when it is over.
export type Line = { id: number; onBeat: boolean; end: number };
// One step of it, about to be put into the channels.
type Put = {
  score: Score;
  id: number;
  feel: Feel;
  from: number;
  // Puts a value there for as long as the part of that name lasts.
  cue: <T>(channel: Channel<T>, name: string, value: T) => void;
};

// Gives what lays out the steps of a line, and tells how many parts it has.
export function createLay(
  parts: Parts,
  asks: Asks,
  times: Times,
): (steps: Laid[], line: Line) => number {
  const { life, legs, hands } = parts;
  const { arm, holding } = hands;
  const doable = createWhichHand(parts, asks);

  // How she holds herself stays until something else is asked of that part,
  // and after a while she eases back by herself. A movement ends.
  function staying(name: string, s: Score, onBeat: boolean) {
    if (onBeat) return 0;
    // Her hands are needed to draw.
    if (holding.draws() && /left|right/.test(name)) return 0;
    const hand = name === "left" || name === "right" ? s[name] : undefined;
    if (hand) return hand.move ? 0 : stays;
    if (name !== "body" || s.body?.moves.length) return 0;
    return (s.body?.set.rise ?? 0) < -1 ? staysLow : stays;
  }

  function putHands({ score: s, id, feel, from, cue }: Put) {
    // A line that has one hand do something lets the other one go, whatever
    // an earlier line had it do.
    for (const side of sides)
      if (s[side]?.holds !== undefined) {
        asks.keeps[side].put({
          ...{ id, value: s[side].holds, feel, from, until: Infinity },
        });
        // Only to put it away is nothing for the hand to do.
        if (Object.keys(s[side]).join() === "holds" && !s[side].holds)
          s[side] = undefined;
      }
    for (const side of sides)
      if (s[side]) cue(asks.hands[side], side, s[side]);
      else if (s[other[side]]) asks.hands[side].end(from, id);
  }
  function putBody({ score: s, id, from, cue }: Put) {
    const leaves = s.go && travels(s.go);
    if (s.go) {
      cue(asks.goes, "go", s.go);
      // Turning keeps how she holds herself; to go somewhere she gets up.
      if (!s.body && leaves) asks.bodies.end(from, id);
    }
    // What she went down for she lets go when she is to stand some other way.
    if (s.body || leaves)
      for (const side of sides)
        if (!s[side] && /Leg|Foot/.test(arm[side].hand.at?.bone ?? ""))
          asks.hands[side].end(from, id);
    // Her feet do one thing: a dance, or go somewhere, or carry her otherwise.
    if (s.feet) cue(asks.treads, "feet", { ...s.feet });
    else if (leaves || s.body?.rests) asks.treads.end(from, id);
    if (s.head) cue(asks.heads, "head", s.head);
    // To the floor she cannot reach on her feet: she goes down for it.
    const down = sides.some((side) => s[side]?.at?.on === "floor");
    if (down && !s.body && legs.up() && !leaves)
      cue(asks.bodies, "body", onHeels);
    if (s.body) cue(asks.bodies, "body", s.body);
  }
  function putRest({ score: s, cue }: Put, begins: number) {
    if (s.eyes) cue(asks.looks, "eyes", s.eyes);
    if (s.face) cue(asks.faces, "face", s.face);
    if (s.view) cue(asks.views, "view", s.view);
    if (s.draw) {
      cue(asks.drawings, "draw", { svg: s.draw, more: false });
      // It stays up for the answer, unless her hands are needed.
      const { last } = asks.drawings;
      if (last) last.until = Infinity; // until it has been shown
    } else if (s.draw === "") asks.drawings.stop(begins);
  }

  return (base, { id, onBeat, end }) => {
    let count = 0;
    let feel: Partial<Feel> = {};
    // One line of poses; those that are written inside a step go beside it.
    const lay = (line: Laid[], over: number, inside: boolean) =>
      line.forEach((step, i) => {
        feel = { ...feel, ...step.score.feel };
        const f = life.feelOf(feel);
        const long = step.until - step.from;
        // On a beat, the pose is there when the beat falls.
        const travel = onBeat ? clamp(long * 0.72, 0.12, 0.5) : undefined;
        const from = travel ? step.from + 0.5 - travel : step.from;
        const score = doable(step.score, id);
        const until = (name: string) => {
          // It lasts until a later step writes the same part again.
          const next = line.find((s, k) => k > i && name in s.score);
          if (next || over < end)
            return (next?.from ?? over) + (onBeat ? 0.5 : 0);
          return (
            end +
            staying(name, score, onBeat) +
            (onBeat || name === "face" ? 0.5 : 0)
          );
        };
        const cue: Put["cue"] = (channel, name, value) => {
          // In a line of its own a movement is done again, in the time it has.
          if (inside) value = fitted(value, long, f);
          if (channel.hold(from, until(name), value)) return;
          channel.put({ id, value, feel: f, from, until: until(name), travel });
          count++;
        };
        const put = { score, id, feel: f, from, cue };
        putHands(put);
        putBody(put);
        putRest(put, step.from);
        for (const track of step.tracks ?? [])
          lay(times.laid(track, step.from, step.until), step.until, true);
      });
    lay(base, end, false);
    return count;
  };
}
