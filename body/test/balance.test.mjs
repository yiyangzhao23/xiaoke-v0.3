// Her balance: she is where she means to be, a disturbance is taken standing or with a
// step, and after a fall she stands again. The disturbance is an impulse on the middle
// of her body.
import assert from "node:assert/strict";
import { test } from "node:test";
import { around, far, impulse, live } from "./weighed.mjs";

test("she is where she means to be", () => {
  const most = (line, seconds) => {
    let off = 0;
    const each = ({ a, b }) => {
      for (const n of ["head", "leftHand", "rightHand"])
        off = Math.max(off, far(a[n].p, b[n].p) * 1000);
    };
    live(line ? [{ at: 0.2, line }] : [], { seconds, each });
    return off;
  };
  assert.ok(most(undefined, 2) < 5); // millimetres
  for (const body of ["crouch", "kneel", "sit", "step 1", "turn 90"])
    assert.ok(most({ body }, 3) < 20, body);
});

// How far her head and her feet go, and how low her head comes.
function sways(by, a, seconds) {
  let [from, head, foot, low] = [undefined, 0, 0, 9];
  const each = ({ t, b }) => {
    if (t < 0.3) return void (from = b);
    head = Math.max(head, far(b.head.p, from.head.p));
    low = Math.min(low, b.head.p[1]);
    for (const n of ["leftFoot", "rightFoot"])
      foot = Math.max(foot, far(b[n].p, from[n].p));
  };
  const disturb = ["spine", impulse(by, a)];
  live([{ at: 0.3, disturb }], { seconds, each });
  return { head, foot, low };
}

test("a small impulse is taken standing", () => {
  for (const a of around(4)) {
    const { head, foot } = sways(10, a, 2);
    assert.ok(head > 0.015 && head < 0.12, `her head goes ${head} m`);
    assert.ok(foot < 0.02, `a foot goes ${foot} m`);
  }
});

test("a larger one is taken with a step", () => {
  for (const a of around(8)) {
    const { foot, low } = sways(25, a, 2.5);
    assert.ok(low > 1.2, `her head comes down to ${low} m`);
    assert.ok(foot > 0.1, `a foot goes ${foot} m`);
  }
});

test("recovery limits lateral leg angle before and after 0.5 s, and she stands again", () => {
  // The lateral angle between the upper legs, in degrees.
  const angle = (b) => {
    const side = far(b.leftUpperLeg.p, b.rightUpperLeg.p);
    const x = b.leftUpperLeg.p.map((v, k) => (v - b.rightUpperLeg.p[k]) / side);
    const [l, r] = ["left", "right"].map((s) => {
      const way = b[s + "LowerLeg"].p.map((v, k) => v - b[s + "UpperLeg"].p[k]);
      return Math.asin(
        way.reduce((sum, v, k) => sum + v * x[k], 0) / Math.hypot(...way),
      );
    });
    return ((l - r) * 180) / Math.PI;
  };
  // The directions in which this impulse is more than a step can take.
  for (const a of around(8)
    .slice(2)
    .map((a) => a + 0.4)) {
    let [fell, lay, last] = [undefined, false, undefined];
    let [early, late] = [0, 0]; // the largest angle: of all, and after 0.5 s
    const each = ({ t, b, a: means, aim: { rests }, flesh }) => {
      if (flesh.topples()) fell ??= t;
      lay ||= !!rests.lies;
      if (fell && !lay) early = Math.max(early, angle(b));
      if (t > fell + 0.5 && !lay) late = Math.max(late, angle(b));
      last = { b, means };
    };
    const disturb = ["hips", impulse(100, a)];
    const { said } = live([{ at: 0.3, disturb }], { seconds: 10, each });
    assert.deepEqual(said, []);
    assert.ok(fell && lay, `she falls at ${a}`);
    assert.ok(early < 60 && late < 35, `angle ${early}, after 0.5 s ${late}`);
    assert.ok(last.b.head.p[1] > 1.45, `her head is at ${last.b.head.p[1]} m`);
    assert.ok(far(last.b.head.p, last.means.head.p) < 0.02);
  }
});

test("on one leg an impulse does not take her far from her place", () => {
  for (const seed of [1, 6, 8]) {
    let [from, is, was, went] = [undefined, undefined, undefined, 0];
    const each = ({ b }) => {
      from ??= b.hips.p;
      [was, is] = [is, b];
      went = Math.max(went, far(is.hips.p, from));
    };
    const todo = [
      { at: 0.1, line: { body: "lift left" } },
      { at: 0.5, disturb: ["spine", impulse(20, 0)] },
    ];
    live(todo, { seconds: 10, seed, each });
    assert.ok(went < 3, `she goes ${went} m`);
    assert.ok(is.head.p[1] > 1.45 && far(is.hips.p, was.hips.p) < 0.01);
  }
});

test("if a number breaks she is drawn as she means to be, and it is said once", () => {
  let most = 0;
  let was;
  const call = (alive) => (alive.flesh().inspect().tree.spin[4] = NaN);
  const each = ({ b }) => {
    most = Math.max(most, was ? far(b.head.p, was) : 0);
    was = b.head.p;
  };
  const todo = [0.3, 1.5].map((at) => ({ at, call }));
  const { said } = live(todo, { seconds: 3, each });
  assert.equal(said.length, 1);
  assert.ok(most < 0.01, `her head jumps ${most} m`);
});
