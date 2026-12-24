// What can be taken in her room, as it moves: held, flying, falling, rolling,
// and lying still again, with the room in its way. A ball rolls; anything else
// slides a little and stays upright. Everything keeps its distance from her.
import {
  about,
  add,
  clamp,
  degree,
  dot,
  mul,
  size,
  sub,
  times,
  turned,
  unit,
  vec,
  zero,
  type Quat,
  type Vec,
} from "../maths/index.ts";
import type { Room, Thing } from "./room.ts";

// Something that does not move: a box, its middle, and how it is turned about
// the upright, in degrees.
export type Box = { at: Vec; half: Vec; turn: number };
export type Ray = { from: Vec; way: Vec };

export type LooseThings = {
  // One step of so many seconds; hers are her joints, where they are now.
  step(seconds: number, hers?: Vec[]): void;
  // Where each thing is: its middle, and how it is turned.
  places(): {
    id: string;
    at: Vec;
    turn: Quat;
    rests: boolean;
    held: boolean;
  }[];
  // Which one a line of sight comes near, and how far away it is. Small things are
  // found from a little beside them. What is behind her is not reached through her.
  under(
    ray: Ray,
    hers?: Vec[],
  ): { id: string; far: number; at: Vec } | undefined;
  // A hand has it there, until it lets go. At once is without the way there.
  hold(id: string, to: Vec, atOnce?: boolean): void;
  // It flies on as it was moved, or as fast as is said.
  drop(id: string, v?: Vec): void;
};

type Loose = {
  thing: Thing;
  ball: boolean;
  r: number;
  mass: number;
  p: Vec; // its middle
  v: Vec;
  q: Quat;
  floor: boolean; // something is under it
  rests: boolean;
  to?: Vec; // where the hand is that holds it
};

const heavy = 9.81;
const fastest = 7; // metres a second: for a room
const pull = 14; // how closely it follows the hand, per second
const quiet = 0.05; // slower than this it lies still
const clear = 0.4; // so far from each of her joints things stay, in metres

// The loose things of a room, lying where its file has them, among what does not move.
export function createLooseThings(room: Room, boxes: Box[]): LooseThings {
  const all = new Map<string, Loose>();
  for (const thing of room.things) {
    if (!thing.hold) continue;
    const [w, h, d] = thing.size;
    all.set(thing.id, {
      thing,
      ball: Math.max(w, h, d) - Math.min(w, h, d) < 0.1 * h,
      r: h / 2,
      mass: thing.mass ?? 0.2,
      p: add(thing.at, [0, h / 2, 0]),
      v: zero,
      q: about([0, 1, 0], thing.face * degree),
      floor: true,
      rests: true,
    });
  }

  // Out of something it is in, by so much that way, and back as it came.
  function bounce(o: Loose, out: Vec, deep: number) {
    o.p = add(o.p, times(out, deep));
    const into = dot(o.v, out);
    if (into >= 0) return;
    // Slow enough, and it does not spring up again.
    const springs = into < -0.35 ? (o.ball ? 0.62 : 0.15) : 0;
    o.v = add(o.v, times(out, -(1 + springs) * into));
  }

  // A thing keeps its distance from her: one that flies falls down there, and one
  // that is held goes round her.
  function keepOff(o: Loose, hers: Vec[]) {
    const outs = hers
      .map(([x, , z]): Vec => [o.p[0] - x, 0, o.p[2] - z])
      .filter((off) => size(off) < clear + o.r)
      .map((off) => unit(off));
    const comes = (out: Vec) => Math.min(0, dot(o.v, out));
    for (const out of outs) o.v = sub(o.v, times(out, comes(out)));
    // Between two of her joints there is no way round.
    if (outs.some((out) => comes(out) < -1e-6)) o.v = [0, o.v[1], 0];
  }

  function strike(o: Loose) {
    const { r } = o;
    let floor = false;
    const { wide, deep } = room.floor;
    for (const [k, half] of [
      [0, wide / 2],
      [2, deep / 2],
    ] as const) {
      const past = Math.abs(o.p[k]) + r - half;
      if (past <= 0) continue;
      const inward = -Math.sign(o.p[k]);
      bounce(
        o,
        vec((i) => (i === k ? inward : 0)),
        past,
      );
    }
    if (o.p[1] < r) {
      bounce(o, [0, 1, 0], r - o.p[1]);
      floor = true;
    }
    for (const box of boxes) {
      const back = about([0, 1, 0], -box.turn * degree);
      const at = turned(back, sub(o.p, box.at));
      if (at.some((v, k) => Math.abs(v) >= box.half[k] + r)) continue;
      const near = vec((k) => clamp(at[k], -box.half[k], box.half[k]));
      const off = sub(at, near);
      const far = size(off);
      if (far >= r) continue;
      let [out, much] = [unit(off), r - far];
      if (far < 1e-9) {
        // Its middle is inside: out by the nearest side.
        const by = at.map((v, k) => box.half[k] - Math.abs(v));
        const k = by.indexOf(Math.min(...by));
        out = vec((i) => (i === k ? Math.sign(at[k]) || 1 : 0));
        much = by[k] + r;
      }
      const round = about([0, 1, 0], box.turn * degree);
      const outside = turned(round, out);
      bounce(o, outside, much);
      floor ||= outside[1] > 0.7;
    }
    return floor;
  }

  function move(o: Loose, h: number, hers: Vec[]) {
    if (o.to) {
      const v = times(sub(o.to, o.p), pull);
      o.v = size(v) > fastest ? times(unit(v), fastest) : v;
    } else if (o.floor) {
      const level: Vec = [o.v[0], 0, o.v[2]];
      const speed = size(level);
      const less = Math.max(0, speed - (o.ball ? 0.45 : 5) * h);
      const v = speed > 0 ? times(level, less / speed) : zero;
      o.v = [v[0], o.v[1], v[2]];
    }
    if (!o.to) o.v = add(o.v, [0, -heavy * h, 0]);
    keepOff(o, hers);
    o.p = add(o.p, times(o.v, h));
    // On the floor it turns as it goes; in the air it spins on.
    const level: Vec = [o.v[2], 0, -o.v[0]];
    const turn = (size(level) / o.r) * h;
    if (o.ball && !o.to && turn > 1e-6)
      o.q = mul(about(unit(level), turn), o.q);
  }

  return {
    step(seconds, hers = []) {
      const time = Math.min(0.1, seconds);
      for (const o of all.values()) {
        if (o.rests && !o.to) continue;
        const n = Math.max(1, Math.ceil(time * 240));
        const h = time / n;
        for (let i = 0; i < n; i++) {
          move(o, h, hers);
          o.floor = strike(o);
        }
        if (o.floor && !o.to && size(o.v) < quiet) {
          o.rests = true;
          o.v = zero;
        }
        o.thing.at = sub(o.p, [0, o.thing.size[1] / 2, 0]);
      }
    },
    places: () =>
      [...all.values()].map(({ thing, p, q, rests, to }) => ({
        ...{ id: thing.id, at: p, turn: q, rests },
        held: !!to,
      })),
    under({ from, way }, hers = []) {
      const n = unit(way);
      const along = (p: Vec) => dot(sub(p, from), n);
      const aside = (p: Vec) => size(sub(p, add(from, times(n, along(p)))));
      const before = hers.filter((p) => aside(p) < clear).map(along);
      let best: ReturnType<LooseThings["under"]>;
      let least = Infinity;
      for (const { thing, p } of all.values()) {
        const [far, past] = [along(p), aside(p)];
        const wide = Math.hypot(...thing.size) / 2 + 0.012 * far;
        if (far <= 0 || past > wide || past / wide >= least) continue;
        if (before.some((hers) => hers < far)) continue;
        [least, best] = [past / wide, { id: thing.id, far, at: p }];
      }
      return best;
    },
    hold(id, to, atOnce = false) {
      const o = all.get(id);
      if (!o) return;
      [o.to, o.rests] = [to, false];
      if (atOnce) o.p = to;
    },
    drop(id, v) {
      const o = all.get(id);
      if (!o?.to) return;
      if (!o.ball) o.q = about([0, 1, 0], o.thing.face * degree);
      o.to = undefined;
      const speed = v ?? o.v;
      const much = size(speed);
      o.v = much > fastest ? times(speed, fastest / much) : speed;
    },
  };
}
