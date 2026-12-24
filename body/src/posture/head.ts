// Her head on her neck: the pose and the nods of a line, how far it goes along with
// her eyes, and how it stays level while her body sways.
import { back, clamp, drift, mix, mul, slerp, still } from "../maths/index.ts";
import type { Eyes, Pose } from "../score/index.ts";
import { Follow, anew, beat, type Cue, type Life } from "../timing/index.ts";
import { angles, type Shape } from "../figure/index.ts";
import type { Ground, Legs } from "../legs/index.ts";
import type { HerFace } from "../face/index.ts";

const headParts = ["turn", "up", "tilt", "poke"];

export type Head = {
  // What it is to do from now on. Lifted is which hand is up.
  take: (t: number, next: Cue<Pose> | undefined, lifted: number) => void;
  // One frame, when her chest is where it will be. Bent is how far she bends
  // without looking up, lifted how far a line has her look up with her body.
  frame: (
    t: number,
    dt: number,
    bent: number,
    lifted: number,
    eyes: Cue<Eyes> | undefined,
  ) => void;
  refresh: () => void;
};

// The head of one body.
export function createHead(
  { body, grow }: Shape,
  life: Life,
  ground: Ground,
  legs: Legs,
  face: HerFace,
): Head {
  const { feelOf } = life;
  const head = new Follow([0, 0, 0, 0]);
  let headCue: Cue<Pose> | undefined;
  let headFrom = 0;

  function take(t: number, headNext: Cue<Pose> | undefined, lifted: number) {
    if (headNext === headCue) return;
    headCue = headNext;
    headFrom = t;
    const pose = headNext?.value ?? life.mood.head;
    const f = headNext?.feel ?? feelOf();
    // A tilt without a side goes towards the hand that is up.
    const flip = pose?.set.anySide && lifted < 0 ? -1 : 1;
    head.aim(
      headParts.map(
        (n) =>
          (pose?.set[n] ?? 0) *
          (n === "tilt" || n === "turn" ? flip : 1) *
          mix(1, f.size, 0.6),
      ),
      t,
      headNext?.travel ?? (headNext ? 0.46 : 0.7) / f.speed,
      { beyond: 0.07 * f.life, tail: 0.3 * f.soft },
    );
  }
  // Turn, up, tilt and poke, with what a movement adds.
  function posed(t: number, dt: number) {
    head.at(t);
    const nod: Record<string, number> = { turn: 0, up: 0, tilt: 0, poke: 0 };
    if (headCue)
      for (const m of headCue.value.moves)
        for (const name of headParts)
          nod[name] +=
            beat(
              m,
              name,
              t - headFrom - (headCue.travel ? headCue.travel * 0.6 : 0.05),
              headCue.feel,
              0.6,
            ) * mix(1, headCue.feel.size, 0.8);
    return head.with(
      headParts.map((n) => nod[n]),
      dt,
    );
  }
  // How level she keeps it: 0 lets it go along with her chest.
  function level(bent: number) {
    // She keeps her head level while her body sways, and lets it go along
    // when she bends.
    // Lying on her back her head lies too, and else she holds it up.
    const { way, much } = legs.lies();
    const flat = way === "back" ? 0.12 : way === "front" ? 0.7 : 0.55;
    return mix(clamp(0.78 - Math.abs(bent) / 70, 0.3, 0.78), flat, much);
  }
  function frame(
    t: number,
    dt: number,
    bent: number,
    lifted: number,
    eyesNext: Cue<Eyes> | undefined,
  ) {
    const unrest = 0.35 + 0.65 * feelOf().life;
    const [hTurn, hUp, hTilt, hPoke] = posed(t, dt);
    face.speechBeats(dt);
    face.look(t, eyesNext);
    const along = face.along(t);
    const chestQ = body.upperChest.q;
    const levelled = slerp(chestQ, still, level(bent));
    const headTurn = clamp(
      hTurn +
        along[0] +
        ground.facing().turn +
        1.3 * unrest * drift(5, life.clock * 0.37),
      -62,
      62,
    );
    const headUp = clamp(
      hUp +
        along[1] +
        ground.facing().up +
        lifted +
        face.nods() +
        0.9 * unrest * drift(6, life.clock * 0.43),
      -42,
      34,
    );
    const headTilt = clamp(
      hTilt + 1.0 * unrest * drift(7, life.clock * 0.29),
      -28,
      28,
    );
    const headGoal = mul(levelled, angles(headUp, headTurn, headTilt));
    const toHead = mul(back(chestQ), headGoal);
    const neckQ = mul(slerp(still, toHead, 0.42), angles(-hPoke * 70, 0, 0));
    grow("neck", "upperChest", neckQ);
    grow("head", "neck", mul(back(body.neck.q), headGoal));
  }
  return { take, frame, refresh: () => void (headCue ??= anew) };
}
