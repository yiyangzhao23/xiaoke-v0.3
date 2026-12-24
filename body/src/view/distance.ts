// How near she is seen: by itself, as somebody asks for it, or as the player holds
// it. 0 is to see her whole, 1 from the waist up. How many pixels that is, is worked
// out in fit.ts.
import { clamp } from "../maths/index.ts";
import { Follow } from "../timing/index.ts";
import type { Framing } from "./types.ts";

const farthest = -1;
const nearest = 1.55; // her face

export type Distance = {
  // How near it is, or is on its way to.
  goal: () => number;
  // How near at a time, and how far the player holds it, 0 to 1.
  at: (t: number) => number;
  held: (t: number) => number;
  // So near, to be there in so many seconds.
  aim: (to: number, t: number, lasts: number) => void;
  // From here on it is the player's, just as it is at the moment.
  hold: () => void;
  // The player comes nearer by that much, or sees her whole.
  approach: (t: number, by: number, lasts: number) => void;
  whole: (t: number) => void;
  // How near by itself from now on.
  stand: (t: number, close: number, atOnce: boolean) => void;
  // By itself again.
  reset: (t: number) => void;
};

// The distance of one view.
export function createDistance(framing: Framing): Distance {
  // What is asked for by whoever moves her or the view, and what the player has
  // it at when nothing is asked for.
  let own = 0;
  let goal = 0;
  let near = new Follow([0]);
  // 1 once the player has moved the view: it keeps its side and its distance
  // then, whatever she does, and only goes along with her.
  let held = new Follow([0]);

  const aim = (to: number, t: number, lasts: number) => {
    goal = clamp(to, -0.4, 1);
    near.aim([goal], t, lasts);
  };
  const hold = () => {
    if (held.value[0] === 1) return;
    held = new Follow([1]);
    goal = framing.near();
    near = new Follow([goal]);
  };
  return {
    ...{ aim, hold },
    goal: () => goal,
    at: (t) => near.at(t)[0],
    held: (t) => held.at(t)[0],
    approach(t, by, lasts) {
      hold();
      goal = clamp(goal + by, farthest, nearest);
      near.aim([goal], t, lasts);
    },
    whole(t) {
      hold();
      goal = 0;
      near.aim([0], t, 0.9);
    },
    stand(t, close, atOnce) {
      own = close;
      if (held.then(t + 9)[0]) return;
      aim(close, atOnce ? -99 : t, atOnce ? 0.02 : 0.8);
    },
    reset(t) {
      aim(own, t, 0.8);
      held.aim([0], t, 0.8);
    },
  };
}
