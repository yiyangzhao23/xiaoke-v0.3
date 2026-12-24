// How she holds herself: her trunk and hips from the numbers of a line, and what the
// rest of her does when a hand needs it. Her head is in head.ts, her breathing in
// breath.ts; stance.ts makes a body of the numbers.
import { clamp, drift, mix } from "../maths/index.ts";
import type { Eyes, Pose } from "../score/index.ts";
import { bodyLimits } from "../language/index.ts";
import {
  Follow,
  anew,
  beat,
  within,
  type Cue,
  type Life,
} from "../timing/index.ts";
import type { Shape } from "../figure/index.ts";
import type { Ground, Legs } from "../legs/index.ts";
import type { HerFace } from "../face/index.ts";
import { createBreath } from "./breath.ts";
import { createHead } from "./head.ts";
import { createStance } from "./stance.ts";
import { helps, type Posture } from "./types.ts";

const bodyParts = [
  "lean",
  "side",
  "turn",
  "shoulders",
  "chest",
  "hips",
  "rise",
  "headUp",
  "apart",
  "lift",
];

// The posture of one body: Posture says what it can be asked.
export function createPosture(
  her: Shape,
  life: Life,
  ground: Ground,
  legs: Legs,
  face: HerFace,
): Posture {
  const { W, deep } = her;
  const { feelOf } = life;
  const stance = createStance(her, legs);
  const breathe = createBreath(life);
  const head = createHead(her, life, ground, legs, face);
  const torso = new Follow(bodyParts.map(() => 0));
  const help = new Follow(helps.map(() => 0));
  let helping = "";
  // Reaching for something she looks down with her back; there, she looks up.
  const looksUp = new Follow([0]);
  let upAt = Infinity;
  let bodyCue: Cue<Pose> | undefined;
  let bodyFrom = 0;
  const sympathy = new Follow([0, 0, 0]); // side, turn, lean
  const bob = { x: 0, v: 0 }; // knees, after a push

  function take(
    t: number,
    bodyNext: Cue<Pose> | undefined,
    headNext: Cue<Pose> | undefined,
    lifted: number,
  ) {
    if (bodyNext !== bodyCue) {
      bodyCue = bodyNext;
      bodyFrom = t;
      const set = (bodyNext?.value ?? life.mood.body)?.set ?? {};
      const f = bodyNext?.feel ?? feelOf();
      torso.aim(
        bodyParts.map((n) => (set[n] ?? 0) * mix(1, f.size, 0.7)),
        t,
        bodyNext?.travel ?? (bodyNext ? 0.62 : 0.85) / f.speed,
        { beyond: 0.06 * f.life, tail: 0.25 * f.soft },
      );
      ground.spread((set.apart ?? 0) * W);
    }
    head.take(t, headNext, lifted);
  }

  // The numbers of bodyParts in a frame: what is held, what a movement adds, and
  // what a hand needs.
  function posed(t: number, dt: number, more: number[]) {
    const act: Record<string, number> = {};
    for (const name of bodyParts) act[name] = 0;
    if (bodyCue)
      for (const m of bodyCue.value.moves)
        for (const name of bodyParts)
          act[name] +=
            beat(
              m,
              name,
              t - bodyFrom - (bodyCue.travel ? bodyCue.travel * 0.6 : 0.08),
              bodyCue.feel,
              0.5,
            ) * bodyCue.feel.size;
    return torso
      .with(
        bodyParts.map((n) => act[n]),
        dt,
      )
      .map((v, i) =>
        within(
          v + (more[helps.findIndex((n) => n === bodyParts[i])] ?? 0),
          bodyLimits[bodyParts[i]],
        ),
      );
  }
  function frame(
    t: number,
    dt: number,
    height: number,
    eyesNext: Cue<Eyes> | undefined,
  ) {
    const alive = feelOf().life;
    const { inhale, lean } = breathe(t, dt, alive);
    bob.v += (-160 * bob.x - 11 * bob.v) * dt;
    bob.x += bob.v * dt;
    life.clock += dt;

    torso.at(t);
    const sym = sympathy.at(t);
    const more = help.at(t);
    const [
      bLean,
      bSide,
      bTurn,
      bShoulders,
      bChest,
      bHips,
      bRise,
      bHead,
      ,
      bLift,
    ] = posed(t, dt, more);
    const unrest = 0.35 + 0.65 * alive;
    const torsoLean =
      bLean +
      sym[2] +
      0.5 * unrest * drift(1, life.clock * 0.31) +
      (life.listening ? 2 : 0);
    const torsoSide =
      bSide + sym[0] + 0.6 * unrest * drift(2, life.clock * 0.27);
    // Her shoulders are a little ahead when she turns.
    const torsoTurn =
      bTurn +
      sym[1] +
      1.0 * unrest * drift(3, life.clock * 0.23) +
      clamp(0.045 * ground.turning(), -14, 14);
    const out = -bChest - 1.1 * inhale;

    stance(
      {
        ...{ lean: torsoLean, side: torsoSide, turn: torsoTurn, out },
        ...{ hips: bHips, bias: W * lean },
        high: -0.006 + deep * bRise + bob.x + height,
        ...{ rise: bRise, lift: bLift, bow: more[5] },
      },
      { t, dt },
    );
    if (t > upAt) {
      looksUp.aim([1], t, 0.8);
      upAt = Infinity;
    }
    head.frame(t, dt, bLean - more[0] * looksUp.at(t)[0], bHead, eyesNext);
    return { raise: bShoulders * W + 0.0012 * inhale };
  }

  return {
    ...{ take, frame, stance },
    rest: () =>
      stance({
        ...{ lean: 0, side: 0, turn: 0, out: 0, hips: 0, bias: 0 },
        ...{ high: 0, rise: 0, lift: 0, bow: 0 },
      }),
    asked: () => bodyCue?.value,
    settled(t) {
      const asked = torso.then(t + 9);
      return (name) => asked[bodyParts.indexOf(name)] ?? 0;
    },
    moves: (t, all) =>
      torso.then(t + 9).some((v, i) => Math.abs(v - torso.value[i]) > 0.05) ||
      all.some((v, i) => Math.abs(v - help.value[i]) > 0.05),
    help(all, t, travel) {
      if (all.join() === helping) return;
      helping = all.join();
      help.aim(all, t, 1.05 * travel, { beyond: 0.02, tail: 0.2 });
      looksUp.aim([0], t, 0.3);
      if (all[0]) upAt = t + travel + 0.7;
    },
    follow: (t, to, f) =>
      sympathy.aim(to, t, 0.8 / f.speed, { beyond: 0.05 * f.life, tail: 0.3 }),
    push: (by) => void (bob.v -= by),
    refresh() {
      bodyCue ??= anew;
      head.refresh();
    },
  };
}
