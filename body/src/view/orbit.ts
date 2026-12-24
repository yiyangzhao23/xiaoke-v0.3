// The side from which she is seen, and from how far above: where the player wants it,
// and where it is at the moment. How near is in distance.ts.
import { clamp, ease, mix } from "../maths/index.ts";

// Never from below: the eyes are not lower than what they look at. And when she is
// down herself, they look down at her, as whoever stands before her would: so far,
// in degrees, once she has lost a third of her height.
const lowest = 0;
const down = 24;
const highest = 80; // from above

// Degrees round her and up.
export type Angles = { yaw: number; pitch: number };
export type Orbit = {
  // Where the player wants to look from, and where that is now.
  readonly goal: Readonly<Angles>;
  readonly is: Readonly<Angles>;
  // From how far above, if what is looked at needs so much.
  pitched: (needs: number) => number;
  // Goes there; pace is how quickly.
  to: (yaw: number, pitch: number, pace: number) => void;
  // Back to the front.
  reset: () => void;
  // One frame. Lost is how much of her height she has lost, 0 to 1.
  frame: (dt: number, lost: number, needs: number) => void;
};

// The way round her, seen from the front to begin with.
export function createOrbit(): Orbit {
  const goal = { yaw: 0, pitch: 0 };
  const is = { yaw: 0, pitch: 0 };
  let quick = 16;
  // From how far above: as the player wants it, or as it is needed for a low part
  // of her or for how low she is.
  let least = lowest;
  const pitched = (needs: number) => Math.max(goal.pitch, needs, least);
  return {
    ...{ goal, is, pitched },
    to(yaw, pitch, pace) {
      goal.yaw = yaw;
      goal.pitch = clamp(pitch, lowest, highest);
      quick = pace;
    },
    reset() {
      is.yaw -= 360 * Math.round(is.yaw / 360);
      Object.assign(goal, { yaw: 0, pitch: 0 });
      quick = 5;
    },
    frame(dt, lost, needed) {
      const needs = mix(lowest, down, ease((lost - 0.12) / 0.2));
      // Up at once and back slowly: it does not go up and down with a dance.
      least +=
        (needs - least) * (1 - Math.exp(-(needs > least ? 8 : 0.8) * dt));
      const go = 1 - Math.exp(-quick * dt);
      is.yaw += (goal.yaw - is.yaw) * go;
      is.pitch += (pitched(needed) - is.pitch) * go;
    },
  };
}
