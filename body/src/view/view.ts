// The player's eyes: from which side she is seen, at what of her, and how near.
// By itself the view goes along with her and keeps her head and hands in sight
// (framing.ts); the player goes round her, up and down (orbit.ts), comes nearer
// (distance.ts), or looks at a part of her (parts.ts).
import { clamp, degree, sub, type Vec } from "../maths/index.ts";
import type { Look } from "../score/index.ts";
import { Follow } from "../timing/index.ts";
import { createDistance } from "./distance.ts";
import { along, createMiddle } from "./middle.ts";
import { createOrbit } from "./orbit.ts";
import { createCloser } from "./parts.ts";
import type { Framing, Picture, Seen, View, Window } from "./types.ts";

const step = 0.45; // nearer, for a word

// The view of her through one window.
export function createView(framing: Framing): View {
  let through: Window | undefined;
  let viewer: Vec | undefined;
  const orbit = createOrbit();
  const distance = createDistance(framing);
  const middle = createMiddle();
  const closer = createCloser();
  const shows = new Follow([0]); // 1 while she holds up something small
  let showing = false;
  let last = -1;

  const turnTo = (yaw: number, pitch: number, pace: number) => {
    distance.hold();
    orbit.to(yaw, pitch, pace);
    middle.comes();
  };
  const reset = (t: number) => {
    orbit.reset();
    middle.comes();
    distance.reset(t);
    closer.look(t, undefined);
  };
  function look(t: number, to: Look, face: number) {
    if (to.usual) return reset(t);
    if (to.at) {
      closer.look(t, to.at === "whole" ? undefined : to.at);
      distance.whole(t);
    }
    const from = (side: number) => {
      const by = face + side - orbit.goal.yaw;
      return by - 360 * Math.round(by / 360);
    };
    let by = 0;
    if (to.side !== undefined) {
      by = from(to.side);
      const opposite = from(-to.side);
      if (to.either && Math.abs(opposite) < Math.abs(by)) by = opposite;
    }
    if (to.at || to.side !== undefined || to.up !== undefined)
      turnTo(orbit.goal.yaw + by, to.up ?? orbit.goal.pitch, 4);
    if (to.near) distance.approach(t, to.near * step, 0.8);
  }

  function frame(t: number, her: Seen, small: boolean): Picture | undefined {
    const dt = last < 0 ? 0 : clamp(t - last, 0, 0.1);
    last = t;
    if (small !== showing)
      shows.aim([(showing = small) ? 1 : 0], t, small ? 0.75 : 1.1);
    const close = distance.at(t);
    const wants = Math.max(0, framing.clear() - close) * shows.at(t)[0];
    const now = close + wants * (1 - distance.held(t));
    orbit.frame(dt, through ? 1 - her.head[0] / through.tall : 0, closer.up());

    const { yaw } = orbit.is;
    const right = [Math.cos(yaw * degree), -Math.sin(yaw * degree)] as const;
    const wide = her.points[0]?.half ?? 0;
    const room = Math.max(0, 0.8 * (framing.side(now) - wide));
    const at = middle.frame(dt, her.spot, right, room);
    const side = Math.max(
      ...her.points.map(({ at: p, half }) => {
        const [x, , z] = sub(p, [at[0], 0, at[1]]);
        return Math.abs(along([x, z], right)) + half;
      }),
    );
    const { head, above, below } = her;
    closer.goes(t);
    const seen = framing.frame(
      t,
      now,
      { head, above, below, side },
      distance.held(t),
    );
    if (!seen || !through) return undefined;
    const all = { scale: seen.scale, at: [at[0], seen.middle, at[1]] as Vec };
    return { ...closer.frame(dt, now, her, through, all), ...orbit.is };
  }

  return {
    ...{ reset, look, frame },
    yaw: () => orbit.goal.yaw,
    pitch: () => orbit.is.pitch,
    viewer: () => viewer ?? [0, 1.55, 2.6],
    watch(from, window) {
      viewer = from;
      through = window;
      framing.see(window);
    },
    near: distance.goal,
    aim: distance.aim,
    stand: distance.stand,
    approach: (t, by) => distance.approach(t, by, 0.25),
    turn: (round, up) =>
      turnTo(orbit.goal.yaw + round, orbit.pitched(closer.up()) + up, 16),
  };
}

// Where the eyes are for a picture, at that distance: never under the floor.
export function eyesOf({ at, yaw, pitch }: Picture, far: number): Vec {
  const up = Math.max(
    pitch * degree,
    Math.asin(clamp((0.1 - at[1]) / far, -1, 1)),
  );
  return [
    at[0] + far * Math.sin(yaw * degree) * Math.cos(up),
    at[1] + far * Math.sin(up),
    at[2] + far * Math.cos(yaw * degree) * Math.cos(up),
  ];
}
