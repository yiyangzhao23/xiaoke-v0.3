// Where she stands and which way she faces, frame by frame. She stays where she went,
// and the way she faces, until something else is asked of her. Her feet step after
// it, or go before it in a dance (../feet/). Going there is in walk.ts and jump.ts,
// turning to the viewer in attends.ts.
import type { Caught, Go, Side, Tread } from "../../score/index.ts";
import type { Cue, Life } from "../../timing/index.ts";
import type { Shape } from "../../figure/index.ts";
import type { View } from "../../view/index.ts";
import type { Room } from "../../room/index.ts";
import { createFeet, type Feet, type Spot } from "../feet/index.ts";
import { createAttends, type Attends } from "./attends.ts";
import { createHeight } from "./height.ts";
import { createHome, type Home } from "./home.ts";
import { createJumps } from "./jump.ts";
import { createPlace, type Place, type Way } from "./place.ts";
import { createSoles, type Soles } from "./sole.ts";
import { createWalks, type Walks } from "./walk.ts";

export type Ground = Pick<Walks, "going" | "turnOf"> &
  Pick<Attends, "regards" | "show" | "stays" | "facing" | "heeds"> &
  Pick<Soles, "step" | "sole"> &
  Pick<Place, "own" | "outside" | "stands" | "turning" | "turns" | "down"> &
  Pick<Home, "spread"> &
  // What carries her at a time, now or later, and where.
  Pick<Feet, "feet" | "weights" | "stood" | "version"> & {
    // One frame: goes where the cue says, or where a dance takes her. Gives how
    // high she is.
    frame: (
      t: number,
      dt: number,
      cue: Cue<Go> | undefined,
      dance?: Cue<Tread>[],
    ) => number;
    goesTo: () => Readonly<Way>;
    moving: (t: number) => boolean;
    // A wide stance low down she takes with her side to the viewer: how far she
    // has to turn for it, nothing when she stands so already, and the turn.
    aside: () => number;
    covers: (t: number, turn?: number) => void;
    // Where a foot is put from where it belongs, x to its own side and z ahead.
    put: (side: Side, at: Spot) => void;
    // Whether her feet are where she stands best, and nothing asks for more.
    closed: () => boolean;
    // Her weight will be there soon: a foot gets there in time, and she stays.
    // Gives whether she can.
    caught: (t: number, to: Caught) => boolean;
    // She is in a room, at once, before anybody sees her.
    enter: (room: Pick<Room, "floor" | "start">) => void;
    // She is there, whatever she was doing.
    lay: (spot: Spot) => void;
  };

// The ground under her: where she stands on it, and her feet.
export function createGround(her: Shape, life: Life, view: View): Ground {
  const { eyes, thigh, shin } = her;
  const { feelOf } = life;
  const place = createPlace(her);
  const { post, stands, settle, then } = place;
  const home = createHome(her);
  const steps = createFeet({
    ...{ stride: place.stride, long: thigh + shin },
    ...{ then, far: place.far, low: place.low },
    ...{ spot: home.spot, under: home.under },
    goal: () => [post.x, post.z, post.yaw],
    within: ([x, z, yaw]) => {
      const at = settle({ x, z, yaw });
      return [at.x, at.z, yaw];
    },
  });
  const { feet } = steps;
  let stale = false; // her feet belong somewhere else
  const jumps = createJumps(her, place, steps, view);
  const walks = createWalks(place, steps, jumps, view, () => (stale = true));
  const { walk, toViewer } = walks;
  const attends = createAttends(eyes, life, view, place, walks);
  const soles = createSoles(her, place, home, feet);
  const height = createHeight(steps);
  let goCue: Cue<Go> | undefined;
  let treads: Cue<Tread>[] = [];
  let dances = false;

  function aside() {
    const by = toViewer();
    return Math.abs(by) > 55 ? 0 : by + (by > 0 ? -90 : 90);
  }
  // Her feet lead in a dance, and otherwise they step after her.
  function treadsOn(t: number, dance: Cue<Tread>[]) {
    if (
      dance.length !== treads.length ||
      dance.some((c, i) => c !== treads[i])
    ) {
      const goesOn = treads.length > dance.length && dance.length;
      treads = dance;
      if (dance.length && !goesOn) steps.dance(dance, t);
      if (!dance.length) stale = true;
      dances = dance.length > 0;
    }
    // First she turns and stands, and then her feet go far apart.
    const busy = place.turns() || feet.left.lasts > 0 || feet.right.lasts > 0;
    if (home.spreads(busy)) stale = true;
    if (stale && !dances && !jumps.jumping(t)) {
      stale = false;
      steps.follow(t);
    }
    const next = steps.centre(t);
    if (next) {
      place.heads({ x: next.at[0], z: next.at[1], yaw: post.yaw });
      place.slide(t, next.lasts);
    }
    const leap = steps.leaps(t);
    if (leap) {
      const [x, z, yaw] = leap.to;
      place.aim({ x, z, yaw }, t, leap.lasts);
    }
  }
  function lay(spot: Spot) {
    place.put(spot);
    steps.place(spot);
    treads = [];
    dances = stale = false;
    jumps.ends();
    attends.ends();
  }

  return {
    ...{ going: walks.going, turnOf: walks.turnOf },
    ...{ regards: attends.regards, show: attends.show, stays: attends.stays },
    ...{ facing: attends.facing, heeds: attends.heeds },
    ...{ step: soles.step, sole: soles.sole },
    ...{ own: place.own, outside: place.outside, stands },
    ...{ turning: place.turning, turns: place.turns, down: place.down },
    ...{ feet, weights: steps.weights, stood: steps.stood },
    ...{ version: steps.version, spread: home.spread },
    ...{ aside, lay },
    frame(t, dt, cue, dance = []) {
      if (cue !== goCue) {
        goCue = cue;
        if (cue) {
          walks.go(cue, t);
          attends.goes(cue.value);
        }
      }
      attends.frame(t);
      jumps.frame(t);
      treadsOn(t, dance);
      place.frame(t, dt);
      const y = height.frame(t, dt);
      steps.frame(t, Math.max(0, y));
      soles.frame(dt);
      attends.head(dt);
      return y - 0.022 * (thigh + shin) * soles.loose() - height.dipped(t);
    },
    goesTo: () => post,
    moving: (t) =>
      then(t + 1).some((v, i) => Math.abs(v - stands()[i]) > 0.01) ||
      jumps.jumping(t) ||
      dances,
    covers(t, turn = aside()) {
      if (!turn || jumps.jumping(t)) return;
      walk(t, { ...post, yaw: post.yaw + turn }, feelOf(), view.near());
    },
    put(side, at) {
      const { moved, other } = home.put(side, at);
      if (moved > 0.02) steps.pace(0.42);
      if (other) stale = true;
    },
    closed: () => !dances && home.closed(),
    caught(t, to) {
      if (jumps.jumping(t)) return false;
      const { centre, low, land, leave } = steps.caught(t, to);
      const [x, z] = centre;
      height.dips({ low, land, leave });
      place.heads(settle({ x, z, yaw: post.yaw }));
      place.slide(t, 0.5);
      return true;
    },
    enter({ floor, start: { at, face } }) {
      place.enter(floor);
      lay([at[0], at[1], face]);
    },
  };
}
