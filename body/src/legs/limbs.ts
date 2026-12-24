// Both her legs from her hips to the floor, whichever way she carries herself: each
// joint is where standing, kneeling and lying (ways/) have it, as far as she is in
// each of them, and the bones turn to that.
import {
  about,
  add,
  back,
  between,
  carry,
  cross,
  degree,
  ease,
  mix,
  mul,
  size,
  slerp,
  sub,
  swing,
  times,
  turned,
  unit,
  type Quat,
} from "../maths/index.ts";
import type { Side } from "../score/index.ts";
import { bendAt, type Shape } from "../figure/index.ts";
import type { Ground } from "./ground/index.ts";
import { sides, type Resting } from "./rests/index.ts";
import {
  measure,
  together,
  type Bed,
  type Goal,
  type Hips,
  type Knee,
  type Kneeling,
  type Lying,
  type Standing,
} from "./ways/index.ts";

type Leg = Knee & { yaw: number; toes: number; bed?: Bed };
export type Limbs = {
  // Puts both legs under her hips, into the body she has in this frame.
  place: (c: Resting, h: Hips, goal: Goal) => void;
  // How each bone of them is turned against the one above it.
  turns: Record<string, Quat>;
};

// Her legs, made of the ways to carry herself.
export function createLimbs(
  her: Shape,
  { feet }: Pick<Ground, "feet">,
  {
    standing,
    kneeling,
    lying,
  }: {
    standing: Standing;
    kneeling: Kneeling;
    lying: Lying;
  },
): Limbs {
  const { J, thigh, shin, body, seat } = her;
  const { long, kneeHigh } = measure(her);
  const turns: Record<string, Quat> = {};
  // How much of the way to its foot a leg gets that may leave the floor.
  const stretched = (far: number) => {
    const [most, soft] = [0.995 * long, 0.12 * long];
    const past = far - (most - soft);
    return past > 0 ? (most - soft * Math.exp(-past / soft)) / far : 1;
  };
  // Where the joints of one leg are.
  function leg(side: Side, c: Resting, h: Hips, goal: Goal): Leg {
    const hip = seat("hips", J[side + "UpperLeg"]);
    const stands = standing.leg(side, c, h, hip, goal);
    const k = c[side];
    const down = kneeling.leg(side, c);
    const lifted = 0.12 * long * ease(3 * k) * ease(3 * (1 - k));
    const bed = c.out > 0 ? lying.leg(side, hip, c) : undefined;
    let foot = add(between(stands.at, down.foot, k), [0, lifted, 0]);
    // A leg in the air comes to its full length gently.
    const way = sub(foot, hip);
    const off = c.still ? 0 : feet[side].off * (1 - k);
    foot = add(hip, times(way, mix(1, stretched(size(way)), off)));
    if (bed) foot = add(between(foot, bed.foot, c.out), bed.arc);
    const yaw = mix(stands.yaw, down.yaw, k);
    const toes = mix(stands.toes, 135, ease(k));
    // The knee points where the foot does.
    const front = turned(about([0, 1, 0], stands.yaw * degree), [0, 0, 1]);
    // It goes with the leg: up before her when that is ahead, and down when it is
    // behind her.
    const swings = swing([0, -1, 0], unit(sub(foot, hip)));
    const ahead = turned(swings, front);
    let to = between(add(hip, times(ahead, 2)), down.knee, ease(k));
    if (bed) to = between(to, add(hip, times(bed.front, 2)), c.out);
    let knee = bendAt(hip, foot, to, thigh, shin);
    // It does not go into the floor.
    for (let i = 0; i < 3 && k > 0 && knee[1] < kneeHigh; i++) {
      to = add(to, [0, 2 * (kneeHigh - knee[1]), 0]);
      knee = bendAt(hip, foot, to, thigh, shin);
    }
    const free = Math.max(1 - k, c.out);
    return { hip, foot, knee, to, yaw, toes, bed, free };
  }
  // The bones of a leg whose joints are there.
  function turn(side: Side, c: Resting, leg: Leg) {
    const { hip, foot, knee, to, yaw, toes, bed } = leg;
    const thighRest = unit(sub(J[side + "LowerLeg"], J[side + "UpperLeg"]));
    const shinRest = unit(sub(J[side + "Foot"], J[side + "LowerLeg"]));
    const u = unit(sub(knee, hip));
    const f = unit(sub(foot, knee));
    // Both parts turn about the knee, however far it is bent.
    const hinge = unit(cross(sub(to, hip), sub(foot, hip)), [1, 0, 0]);
    const uq = carry(thighRest, [0, 0, 1], u, cross(u, hinge));
    const fq = carry(shinRest, [0, 0, 1], f, cross(f, hinge));
    let sq = mul(
      about([0, 1, 0], yaw * degree),
      about([1, 0, 0], toes * degree),
    );
    if (bed) sq = slerp(sq, bed.sole, c.out);
    turns[side + "UpperLeg"] = mul(back(body.hips.q), uq);
    turns[side + "LowerLeg"] = mul(back(uq), fq);
    turns[side + "Foot"] = mul(back(fq), sq);
    body[side + "UpperLeg"] = { p: hip, q: uq };
    body[side + "LowerLeg"] = { p: knee, q: fq };
    body[side + "Foot"] = { p: foot, q: sq };
  }
  return {
    turns,
    place(c, h, goal) {
      const each = {
        left: leg("left", c, h, goal),
        right: leg("right", c, h, goal),
      };
      together(her, each, c.tilt);
      for (const side of sides) turn(side, c, each[side]);
    },
  };
}
