// What is asked of her at the moment: a channel for each part of her that a line can
// move, and which lines are still going on. It does nothing with it: a line is laid
// out in line/lay.ts, and frame.ts looks up what holds now.
import {
  sides,
  type Eyes,
  type Face,
  type Go,
  type Hand,
  type Look,
  type Pose,
  type Side,
  type Tread,
} from "../../score/index.ts";
import { Channel, type Cue } from "../../timing/index.ts";
import type { Drawn } from "../../arms/index.ts";

// What became of a line, by its number.
export type Report = {
  id: number;
  what: "done" | "cut" | "cannot" | "noticed";
  why?: string;
};

export type Asks = {
  readonly hands: Readonly<Record<Side, Channel<Hand>>>;
  readonly heads: Channel<Pose>;
  readonly bodies: Channel<Pose>;
  readonly looks: Channel<Eyes>;
  readonly faces: Channel<Face>;
  readonly drawings: Channel<Drawn>;
  // What each hand is to have in it, until something else is said.
  readonly keeps: Readonly<Record<Side, Channel<string>>>;
  readonly goes: Channel<Go>;
  readonly treads: Channel<Tread>;
  readonly views: Channel<Look>;
  // The last line that said where she faces, or is seen from.
  faced: number;
  // A line begins, with so many parts; it is done when all of them are.
  begin: (id: number, parts: number, says: string) => void;
  report: (what: Report) => void;
  // The reports since the last time, once.
  reports: () => Report[];
  // The movements that are going on, by name.
  doing: () => string;
  // Everything ends now, softly. What she has in her hands stays.
  stop: (t: number) => void;
};

// Nothing is asked of her yet.
export function createAsks(): Asks {
  const reports: Report[] = [];
  const open = new Map<number, { parts: number; cut: boolean; says: string }>();
  const ended = (cue: Cue<unknown>, cut: boolean) => {
    const line = open.get(cue.id);
    if (!line) return;
    line.cut ||= cut;
    if (--line.parts <= 0) {
      open.delete(cue.id);
      reports.push({ id: cue.id, what: line.cut ? "cut" : "done" });
    }
  };
  const channels = {
    hands: { left: new Channel<Hand>(ended), right: new Channel<Hand>(ended) },
    heads: new Channel<Pose>(ended),
    bodies: new Channel<Pose>(ended),
    looks: new Channel<Eyes>(ended),
    faces: new Channel<Face>(ended),
    drawings: new Channel<Drawn>(ended),
    goes: new Channel<Go>(ended),
    treads: new Channel<Tread>(ended),
    views: new Channel<Look>(ended),
  };
  return {
    ...channels,
    keeps: {
      left: new Channel<string>(() => {}),
      right: new Channel<string>(() => {}),
    },
    faced: -1,
    begin: (id, parts, says) => void open.set(id, { parts, cut: false, says }),
    report: (what) => void reports.push(what),
    reports: () => reports.splice(0),
    doing: () =>
      [...open.values()]
        .map((line) => line.says)
        .filter(Boolean)
        .join("、"),
    stop(t) {
      const { hands, heads, bodies, looks, faces } = channels;
      const { drawings, goes, treads, views } = channels;
      for (const side of sides) hands[side].stop(t);
      for (const channel of [heads, bodies, looks, faces]) channel.stop(t);
      for (const channel of [drawings, goes, treads, views]) channel.stop(t);
    },
  };
}

// Whether she goes somewhere, and does not only turn.
export const travels = (go: Go): boolean =>
  !!(go.side || go.near || go.jump || go.to !== undefined);
