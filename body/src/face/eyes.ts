// Where her eyes go: where a line sends them, and by themselves a glance at nothing
// now and then. Her lids are in lids.ts; her head follows in posture.
import {
  add,
  back,
  clamp,
  degree,
  mix,
  sub,
  turned,
  unit,
  type Vec,
} from "../maths/index.ts";
import type { Eyes } from "../score/index.ts";
import { Follow, anew, type Cue, type Life } from "../timing/index.ts";
import { angles, type Shape } from "../figure/index.ts";
import type { Ground } from "../legs/index.ts";
import type { View } from "../view/index.ts";
import type { HerLids } from "./lids.ts";
import type { Gaze } from "./types.ts";

export type HerEyes = {
  // Where they are to go, in every frame.
  look: (t: number, cue: Cue<Eyes> | undefined) => void;
  // How they are turned in the head; hand is where hers is, to look at it.
  gaze: (t: number, hand: Vec) => Gaze;
  // How far the head goes along with them, turn and up.
  along: (t: number) => number[];
  // What was asked of them, if anything was.
  asked: () => Eyes | undefined;
  // Whether that is made to be seen.
  signs: () => boolean;
  refresh: () => void;
};

// Her eyes, which look at the viewer when nothing else is said.
export function createEyes(
  { eyes, body, seat }: Shape,
  life: Life,
  ground: Ground,
  view: View,
  lids: HerLids,
): HerEyes {
  const { random } = life;
  const eyesTo = new Follow([0, 0]);
  let lookCue: Cue<Eyes> | undefined;
  const headFollows = new Follow([0, 0]);
  let glance = { until: 0, turn: 0, up: 0, next: 3 };
  let flick = { next: 0, turn: 0, up: 0 };

  function turnEyes(t: number, turn: number, up: number) {
    const far = Math.hypot(turn - eyesTo.value[0], up - eyesTo.value[1]);
    eyesTo.aim([turn, up], t, 0.05 + 0.0018 * far);
    headFollows.aim([turn * 0.36, up * 0.3], t, 0.45, {
      wait: 0.06,
      tail: 0.3,
    });
    if (far > 12) lids.jumps(t);
  }
  function look(t: number, cue: Cue<Eyes> | undefined) {
    const free = !cue && !life.mood.eyes;
    if (cue !== lookCue) {
      lookCue = cue;
      const e = cue?.value ?? life.mood.eyes;
      glance.until = 0;
      glance.next = t + mix(5, 11, random());
      turnEyes(t, e?.turn ?? 0, e?.up ?? 0);
      lids.shut(clamp(e?.lids ?? 0, 0, 1), t, e?.lids ? 0.35 : 0.22);
    } else if (free && life.level <= 0.01 && !life.listening) {
      // Now and then she looks at nothing for a moment.
      if (glance.until && t > glance.until) {
        glance.until = 0;
        turnEyes(t, 0, 0);
      } else if (!glance.until && t > glance.next) {
        glance.until = t + mix(0.7, 1.6, random());
        glance.next = glance.until + mix(5, 13, random());
        const s = random() < 0.5 ? -1 : 1;
        turnEyes(t, s * mix(10, 24, random()), mix(-14, 9, random()));
      }
    } else if (glance.until && (life.level > 0.01 || life.listening)) {
      glance.until = 0;
      turnEyes(t, 0, 0);
    }
    if (t > flick.next) {
      flick = {
        next: t + mix(0.35, 1.7, random() ** 2),
        turn: mix(-1.6, 1.6, random()),
        up: mix(-1, 1, random()),
      };
    }
  }
  function target(t: number, hand: Vec): Vec {
    const [turn, up] = eyesTo.at(t);
    if (
      lookCue?.value.to === "hand" ||
      (!lookCue && life.mood.eyes?.to === "hand")
    ) {
      return hand;
    }
    const from = seat("head", eyes);
    const there = ground.own(view.viewer());
    // She does not look behind her.
    const to = Math.atan2(there[0], there[2]) / degree;
    const far = Math.hypot(there[0], there[2]);
    const heeded = to * ground.heeds(to) * degree;
    const way = sub(
      [far * Math.sin(heeded), there[1], far * Math.cos(heeded)],
      from,
    );
    const q = angles(up + flick.up, turn + flick.turn, 0);
    return add(from, turned(q, way));
  }
  function gaze(t: number, hand: Vec): Gaze {
    const eyesAt = seat("head", eyes);
    const aim = target(t, hand);
    const inHead = turned(back(body.head.q), unit(sub(aim, eyesAt)));
    // Eyes that look at something turn only so far. On purpose they go further.
    const [willTurn, willUp] = eyesTo.value;
    const past = (v: number, most: number) =>
      Math.sign(v) * Math.max(0, Math.abs(v) - most);
    return {
      past: { turn: past(willTurn, 28), up: past(willUp, 24) },
      turn: Math.atan2(inHead[0], inHead[2]) / degree,
      up: Math.asin(clamp(inHead[1], -1, 1)) / degree,
    };
  }

  return {
    ...{ look, gaze },
    along: (t) => headFollows.at(t),
    asked: () => lookCue?.value ?? life.mood.eyes,
    signs: () => !!lookCue?.value?.sign,
    refresh: () => void (lookCue ??= anew),
  };
}
