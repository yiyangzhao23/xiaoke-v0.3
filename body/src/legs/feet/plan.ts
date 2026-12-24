// The plan of both feet: every way of a foot through the air, that it is on or that
// is still to come, in time. Who makes the ways: follow.ts, dance.ts and caught.ts.
// How a foot moves along one: feet.ts.
import { type Side } from "../../score/index.ts";
import { Steer } from "../../timing/index.ts";

export type Spot = readonly number[]; // x, z and degrees
export const sides = ["left", "right"] as const;

// One way of a foot through the air, and how it is there until the next one.
export type Key = {
  leave: number;
  land: number;
  to: Spot;
  up: number; // how high it is there: 0 is on the floor
  arc: number; // how much higher it goes on its way
  carries: boolean;
  slides?: boolean; // it stays on the floor, and carries her on its way
  falls?: boolean; // her whole body is in the air with it
};
// What the feet ask of where she stands and goes (ground/).
export type Ways = {
  stride: number;
  long: number; // a leg
  then: (t: number) => Spot; // where she stands at a time
  goal: () => Spot; // and in the end
  // Where a foot belongs when she stands there, and from a foot back to that.
  spot: (side: Side, at: Spot) => Spot;
  under: (side: Side, foot: Spot) => Spot;
  far: (a: Spot, b: Spot) => number; // in steps
  low: () => number;
  within: (at: Spot) => Spot; // on the floor of the room
};
export type Foot = {
  keys: Key[];
  begun: Key | undefined;
  way: Steer;
  at: Spot;
  lift: number;
  off: number; // how much of her weight is off it, 0 to 1
  toes: number; // how far they point down, degrees
  lasts: number; // 0 is on the ground
  // How far it is up in this step, and was when the step began.
  on: number;
  arc: number;
  from: { on: number; high: number; at: number };
};
// All of her through the air, with where it takes her.
type Leap = { leave: number; land: number; to: Spot };
export type Plan = {
  feet: Record<Side, Foot>;
  last: (side: Side) => Key;
  inAir: (t: number, side: Side) => Key | undefined;
  // What has not begun is not going to. Gives when both feet are down.
  drop: (t: number) => number;
  // No further step: what is in the air comes down where she stops. Gives when.
  halt: (t: number, at: Spot) => number;
  // Both feet through the air with her, there and back on the floor.
  leap: (leave: number, land: number, to: Spot) => void;
  // A leap that begins now, with where it takes her.
  leaps: (t: number) => { to: Spot; lasts: number } | undefined;
  // Both feet are there at once.
  place: (at: Spot) => void;
  version: () => number; // another one whenever the plan is changed
};

export const apart = (a: Spot, b: Spot): number =>
  Math.hypot(a[0] - b[0], a[1] - b[1]);
// How long a step takes: longer the further it is.
export const swing = (from: Spot, to: Spot, wish: number): number =>
  Math.max(wish, apart(to, from) / 2.4);

const resting = (to: Spot): Key => ({
  ...{ leave: -9, land: -9, to, up: 0, arc: 0, carries: true },
});
const newFoot = (at: Spot): Foot => ({
  keys: [resting(at)],
  begun: undefined,
  way: new Steer([...at, 0]),
  at,
  ...{ lift: 0, off: 0, toes: 0, lasts: 0 },
  ...{ on: 0, arc: 0, from: { on: 0, high: 0, at: -9 } },
});

// The plan, with both feet on the floor where they belong.
export function createPlan({ spot }: Pick<Ways, "spot">): Plan {
  const feet = {
    left: newFoot(spot("left", [0, 0, 0])),
    right: newFoot(spot("right", [0, 0, 0])),
  };
  let version = 0;
  let leaps: Leap[] = [];

  const last = (side: Side) => {
    const { keys } = feet[side];
    return keys[keys.length - 1]; // there is always one
  };
  const inAir = (t: number, side: Side) =>
    feet[side].keys.find((k) => k.leave <= t && k.land > t);
  function drop(t: number) {
    version++;
    leaps = leaps.filter((k) => k.leave <= t);
    for (const side of sides) {
      const f = feet[side];
      f.keys = f.keys.filter((k) => k.leave <= t);
    }
    return Math.max(...sides.map((s) => last(s).land)) + 0.05;
  }
  return {
    ...{ feet, last, inAir, drop },
    halt(t, at) {
      const down = drop(t);
      for (const side of sides) {
        const k = inAir(t, side);
        if (k && !k.falls && k.land - t > 0.06)
          Object.assign(k, { to: spot(side, at), up: 0, carries: true });
      }
      return down;
    },
    leap(leave, land, to) {
      version++;
      leaps.push({ leave, land, to });
      for (const side of sides)
        feet[side].keys.push({
          ...{ leave, land, to: spot(side, to), up: 0, arc: 0 },
          ...{ carries: true, falls: true },
        });
    },
    leaps(t) {
      const k = leaps[0];
      if (!k || k.leave > t) return undefined;
      leaps.shift();
      return { to: k.to, lasts: k.land - k.leave };
    },
    place(at) {
      for (const side of sides) {
        const f = feet[side];
        f.keys = [resting(spot(side, at))];
        f.begun = undefined;
      }
      leaps = [];
      version++;
    },
    version: () => version,
  };
}
