// Her muscles: every joint is drawn to where she means it. She knows beforehand what
// each has to give (effort, from foresight/), so they may be soft. How strong they
// are is in strength.ts.
import { back, mul, unspin } from "../../maths/index.ts";
import { type Aim, type Body, quatOf, within } from "../body/index.ts";
import { strengthOf } from "./strength.ts";

const ends = 3; // how much harder a joint's end is than its muscle

/** Part i has its number at i, its three from 3 * i and its turn from 4 * i. */
export type Muscles = {
  readonly strong: Float64Array; // newton metres, at most
  readonly tone: Float64Array; // how much of its strength a joint has now, 0 to 1
  // How much a joint is one of a leg that stands. What that one gives is
  // foreseen, and by itself it hardly keeps its angle.
  readonly under: Float64Array;
  // How every joint is to be turned at the end of a frame, and at its beginning.
  readonly goal: Float64Array;
  readonly goalWas: Float64Array;
  readonly rates: Float64Array; // how fast a part turns against the other
  readonly effort: Float64Array; // what a joint has to give, as she foresees it
  readonly room: Float64Array; // how far a joint goes when she has let go, radians
  // ---- once a frame
  tones(own: Readonly<Record<string, number>> | undefined): void;
  starts(aim: Aim): void; // as she means to be, at once
  follows(aim: Aim, was: Aim, seconds: number): void; // on to a new aim
  goesShort(): void; // the short way round, when the goal is known
  foreseesNothing(): void;
  // ---- in every small step: at t between the beginning of the frame, 0, and its
  // end, 1. Loose: she has let go, and only the ends of the joints hold her.
  act(t: number, h: number, loose: boolean): void;
  spare(): void;
};

export function createMuscles(body: Body): Muscles {
  const { names, n, tree } = body;
  const { parent } = tree;
  const { strong, stiff, damp, stands } = strengthOf(body);
  const each = (k: number) => new Float64Array(k * n);
  const [tone, under, room] = [each(1).fill(1), each(1), each(1)];
  const eased = each(1).fill(1); // how much of it a muscle can give at most
  const [goal, goalWas] = [each(4), each(4)];
  const [rates, effort] = [each(3), each(3)];

  function follows(aim: Aim, was: Aim, seconds: number) {
    for (let i = 1; i < n; i++) {
      const r = unspin(mul(quatOf(aim.own, i), back(quatOf(was.own, i))));
      for (let k = 0; k < 3; k++) rates[3 * i + k] = r[k] / seconds;
    }
    goalWas.set(goal);
    goal.set(aim.own);
  }
  // Either sign is the same turn; the way between the two is the short one.
  function goesShort() {
    for (let b = 4; b < 4 * n; b += 4) {
      let same = 0;
      for (let k = 0; k < 4; k++) same += goal[b + k] * goalWas[b + k];
      if (same < 0) for (let k = 0; k < 4; k++) goal[b + k] = -goal[b + k];
    }
  }

  function act(t: number, h: number, loose: boolean) {
    const { turn: q, spin: o, R } = tree;
    const [now, then] = [goal, goalWas];
    for (let i = 1; i < n; i++) {
      const [a, b] = [3 * i, 4 * i];
      const p = parent[i];
      const [pa, pb, pm] = [3 * p, 4 * p, 9 * p];
      // How she means it to be turned at the end of this step.
      const ax = then[b] + (now[b] - then[b]) * t,
        ay = then[b + 1] + (now[b + 1] - then[b + 1]) * t,
        az = then[b + 2] + (now[b + 2] - then[b + 2]) * t,
        aw = then[b + 3] + (now[b + 3] - then[b + 3]) * t;
      const px = q[pb],
        py = q[pb + 1],
        pz = q[pb + 2],
        pw = q[pb + 3];
      const tx = pw * ax + px * aw + py * az - pz * ay,
        ty = pw * ay - px * az + py * aw + pz * ax,
        tz = pw * az + px * ay - py * ax + pz * aw,
        tw = pw * aw - px * ax - py * ay - pz * az;
      const x = q[b],
        y = q[b + 1],
        z = q[b + 2],
        w = q[b + 3];
      // How far it is from there, as an axis times an angle.
      const ew = w * tw + x * tx + y * ty + z * tz;
      const ex = x * tw - w * tx - y * tz + z * ty,
        ey = y * tw - w * ty - z * tx + x * tz,
        ez = z * tw - w * tz - x * ty + y * tx;
      const s = Math.sqrt(ex * ex + ey * ey + ez * ez);
      const angle =
        ((ew < 0 ? -2 : 2) * (s < 1e-6 ? 1 : Math.atan2(s, Math.abs(ew)) / s)) /
        (s < 1e-6 ? Math.abs(ew) : 1);
      const [dx, dy, dz] = [angle * ex, angle * ey, angle * ez];
      // How fast it turns against the other part, and how fast it should.
      const ox = o[a] - o[pa],
        oy = o[a + 1] - o[pa + 1],
        oz = o[a + 2] - o[pa + 2];
      const vx = rates[a],
        vy = rates[a + 1],
        vz = rates[a + 2];
      const rx = R[pm] * vx + R[pm + 1] * vy + R[pm + 2] * vz,
        ry = R[pm + 3] * vx + R[pm + 4] * vy + R[pm + 5] * vz,
        rz = R[pm + 6] * vx + R[pm + 7] * vy + R[pm + 8] * vz;
      const k = eased[i];
      const much = under[i];
      const K = stiff[i] * tone[i] * (1 - 0.85 * much);
      const D =
        Math.sqrt(tone[i]) * (damp[i] + (0.15 * stands[i] - damp[i]) * much);
      const K1 = K * h + D;
      // When she has let go, a joint still ends where a body's does. That is no
      // muscle, and does not tire.
      const far = loose ? Math.abs(angle) * s : 0;
      const S = far > room[i] ? ends * stiff[i] * (1 - room[i] / far) : 0;
      const S1 = S ? S * h + damp[i] : 0;
      tree.bend(
        i,
        k * (effort[a] - K * dx - K1 * ox + D * rx) - S * dx - S1 * ox,
        k * (effort[a + 1] - K * dy - K1 * oy + D * ry) - S * dy - S1 * oy,
        k * (effort[a + 2] - K * dz - K1 * oz + D * rz) - S * dz - S1 * oz,
        h * (k * K1 + S1),
      );
    }
  }
  // No muscle gives more than it has. How much of itself it can give is known
  // when the step is worked out, and holds for the next one.
  function spare() {
    const { bent, gives, rush } = tree;
    for (let i = 1; i < n; i++) {
      const [a, s, p] = [3 * i, 6 * i, 6 * parent[i]];
      const g = gives[i];
      const x = bent[a] - g * (rush[s] - rush[p]),
        y = bent[a + 1] - g * (rush[s + 1] - rush[p + 1]),
        z = bent[a + 2] - g * (rush[s + 2] - rush[p + 2]);
      const much = Math.sqrt(x * x + y * y + z * z) / eased[i];
      eased[i] = within(strong[i] * tone[i], much);
    }
  }

  return {
    ...{ strong, tone, under, goal, goalWas, rates, effort, room },
    ...{ follows, goesShort, act, spare },
    tones(own) {
      for (let i = 0; i < n; i++) tone[i] = own?.[names[i]] ?? 1;
    },
    starts: (aim) => goal.set(aim.own),
    foreseesNothing() {
      rates.fill(0);
      effort.fill(0);
      under.fill(0);
    },
  };
}
