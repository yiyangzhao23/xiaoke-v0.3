// When she falls. No foot can help any more: she lets go of all she meant to do, and
// lets the floor have her. When she lies still, she is told so, and from there her
// muscles take her to how she means to lie. When it begins is decided in slips.ts,
// how her joints are bent stands in curl.ts.
import {
  back,
  ease,
  mix,
  mul,
  size,
  slerp,
  unspin,
  zero,
  type Quat,
  type Vec,
} from "../../maths/index.ts";
import {
  type Aim,
  type Body,
  type Clock,
  type Meant,
  quatOf,
} from "../body/index.ts";
import type { Floor, Muscles, Waist } from "../forces/index.ts";
import type { Foresight } from "../foresight/index.ts";
import type { Legs } from "../legs/index.ts";
import type { Balance } from "./balance.ts";
import { curl } from "./curl.ts";
import { createSlips } from "./slips.ts";
import { keepTogether } from "./together.ts";

const gathersIn = 0.7; // seconds from lying as she fell to lying as she means

export type Fall = {
  topples(): boolean; // from when she lets go until she lies as she means
  loose(): boolean; // and of that, the time until she gathers herself
  // Once a frame, before anything else: whether she lets go now.
  begins(seconds: number): void;
  drops(aim: Aim, seconds: number): void; // once a frame, while she falls
  keeps(aim: Aim, h: number): void; // in every small step, while she falls
  // Once she lies still, or has been down for long enough, and only once: where her
  // hips are, and how they are turned.
  lying(): { p: Vec; q: Quat } | undefined;
};

export function createFall(
  body: Body,
  its: {
    clock: Clock;
    meant: Meant;
    floor: Floor;
    muscles: Muscles;
    waist: Waist;
    legs: Legs;
    foresight: Foresight;
    balance: Balance;
  },
): Fall {
  const { names, n, tree } = body;
  const { parent } = tree;
  const { clock, muscles, legs } = its;
  const { goal, goalWas, tone, room } = muscles;
  const slips = createSlips(body, its);
  const curls = names.map(curl);
  // When it began, how long she has been still, and when she began to gather herself.
  let fallen: { since: number; still: number; gathers?: number } | undefined;

  const loose = () => !!fallen && fallen.gathers === undefined;
  const gathered = () =>
    fallen?.gathers === undefined
      ? 0
      : ease((clock.time - fallen.gathers) / gathersIn);

  function begins(seconds: number) {
    if (fallen || !slips.lost(seconds)) return;
    fallen = { since: clock.time, still: 0 };
    // A joint that is past its end already comes back to it slowly.
    curls.forEach(({ turn, most }, i) => {
      const is = i ? mul(back(tree.turnOf(parent[i])), tree.turnOf(i)) : turn;
      room[i] = Math.max(most, size(unspin(mul(is, back(turn)))) + 0.1);
    });
    its.balance.forgets();
    legs.forgets();
  }

  // How her joints are bent now, and how much holds them there.
  function curlsUp(aim: Aim, since: number, u: number, seconds: number) {
    const lets = ease((clock.time - since) / 0.15); // how much she has let go
    // She holds herself while she falls, and once she is down she goes slack.
    const slack = 1 - 0.85 * ease((clock.time - since - 0.5) / 0.7);
    for (let i = 1; i < n; i++) {
      const held = curls[i].tone * slack;
      const to = slerp(curls[i].turn, quatOf(aim.own, i), u);
      // From where she was going, and no more from what she still means.
      const from = quatOf(goalWas, i);
      const turn = u ? to : slerp(from, to, 1 - Math.exp(-seconds / 0.08));
      for (let k = 0; k < 4; k++) goal[4 * i + k] = turn[k];
      tone[i] *= mix(mix(1, held, lets), 1, u);
      room[i] = Math.max(curls[i].most, room[i] - 2 * seconds);
    }
  }
  function drops(aim: Aim, seconds: number) {
    if (!fallen) return;
    const u = gathered();
    curlsUp(aim, fallen.since, u, seconds);
    muscles.foreseesNothing();
    its.waist.helps = { force: zero, moment: zero };
    its.foresight.from = undefined;
    its.meant.letsGo();
    // Is she still?
    const { goes } = tree.whole();
    const spins = Math.max(...Array.from(tree.spin, Math.abs));
    const calms = size(goes) < 0.08 && spins < 1.5;
    fallen.still = calms ? fallen.still + seconds : 0;
    if (u === 1) fallen = undefined;
  }

  return {
    ...{ loose, begins, drops },
    topples: () => !!fallen,
    keeps: (aim, h) => keepTogether(body, legs.legs, aim, gathered(), h),
    lying() {
      if (!fallen || fallen.gathers !== undefined) return;
      if (fallen.still < 0.25 && clock.time - fallen.since < 4) return;
      fallen.gathers = clock.time;
      return { p: tree.placeOf(0), q: tree.turnOf(0) };
    },
  };
}
