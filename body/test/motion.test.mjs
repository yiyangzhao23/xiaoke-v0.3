// What a line makes of her, where it is plainly right or wrong. Whether she looks
// alive is for a person to see.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createMotion } from "../src/index.ts";
import { figure, stand, watch, wrong } from "./watch.mjs";

// A model may write any number, also one that is far too large.
test("whatever number is written, she stays on her feet", () => {
  const numbers = [-1e6, -22, 22, 1e6];
  const lines = numbers.flatMap((n) => [
    ...["lean", "side", "turn", "shoulders", "chest", "hips", "rise"].map(
      (part) => ({ body: { [part]: n } }),
    ),
    ...["hips", "rise", "side"].map((part) => ({
      body: { move: { [part]: n, rate: 9 } },
    })),
    { head: [n, n, n] },
    { body: `step ${n}` },
    { body: `jump ${n}` },
    { right: { at: ["cheek", n, n, n] } },
    { right: { at: [n, n, n], move: { side: n, bend: n, x: n, rate: n } } },
  ]);
  const found = [];
  for (const line of lines) {
    let far = 0;
    const each = (t, now, motion, { hips, bones }) => {
      const { ground } = motion.inspect();
      const numbers = [...Object.values(bones).flat(), ...hips, ...ground];
      const over = Math.hypot(hips[0] - ground[0], hips[2] - ground[1]);
      if (numbers.some((v) => !Number.isFinite(v))) far = Infinity;
      far = Math.max(far, over);
    };
    const worst = watch([{ at: 0, line }], { seconds: 2.5, each });
    // Wild numbers may look wild, so a joint may be quicker here.
    const { inside, jump, slide } = worst;
    if (wrong({ inside, slide, jump: jump * 0.65 }) || far > 0.3)
      found.push({ line, far, ...worst });
  }
  assert.deepEqual(found, []);
});

// She bends, crouches or lifts a foot for it by herself.
test("a hand gets to her feet and to what she has on her", () => {
  const butterfly = { name: "蝴蝶", side: "right", bone: "head", size: 0.18 };
  const things = [{ ...butterfly, at: [-0.21, 0.18, 0.09] }];
  for (const [at, body] of [
    ["foot"],
    ["left foot"],
    ["foot", "crouch"],
    ["knee"],
    ["elbow"],
    ["头上的蝴蝶"],
  ]) {
    let miss = Infinity;
    const each = (_, now, motion) =>
      (miss = motion.asked().right?.miss ?? miss);
    const line = { right: { at }, body };
    const worst = watch([{ at: 0, line }], { seconds: 1.9, things, each });
    assert.ok(miss < 0.04, `${at}: ${miss} m away`);
    assert.ok(!wrong(worst), JSON.stringify({ at, ...worst }));
  }
});

test("each part goes round its own list, on the beat", () => {
  const turned = [];
  const each = (_, now) => {
    const yaw = (q) => Math.sign(Math.round(20 * q[1]));
    turned.push([yaw(now.head.q), Math.sign(now.hips.p[0])]);
  };
  const line = {
    ...{ bpm: 60, lasts: 6 },
    head: ["turn left", "turn right"],
    body: ["hip left", "hip left", "hip right"],
  };
  watch([{ at: 0, line }], { seconds: 6.4, each, rate: 60 });
  // The first beat falls half a second after the line.
  const at = (beat) => turned[Math.round(60 * (beat + 0.55))];
  assert.deepEqual(
    [0, 1, 2, 3, 4, 5].map((beat) => at(beat)),
    [
      ...[
        [1, 1],
        [-1, 1],
        [1, -1],
      ],
      ...[
        [-1, 1],
        [1, 1],
        [-1, -1],
      ],
    ],
  );
});

test("her feet are down on the beat, and a foot twice is a hop", () => {
  const motion = createMotion(figure, 1);
  let t = 0;
  const go = (until, each) => {
    while (t < until) {
      const at = stand(motion.frame((t += 1 / 60)));
      each?.(["left", "right"].map((s) => at[s + "Foot"].p[1] - floor[s]));
    }
  };
  const floor = {
    left: figure.joint.leftFoot[1],
    right: figure.joint.rightFoot[1],
  };
  go(1);
  motion.play({ bpm: 120, feet: "R L R R L", lasts: 3 });
  // What comes down on which beat, and before which one she is in the air.
  const down = ["right", "left", "right", "right", "left"];
  for (const [i, side] of down.entries()) {
    let flew = false;
    go(1.45 + 0.5 * i, (up) => (flew ||= Math.min(...up) > 0.01));
    assert.equal(flew, i === 3, `in the air before beat ${i + 1}`);
    go(1.55 + 0.5 * i);
    const { feet } = motion.inspect();
    assert.equal(feet[side].lasts, 0, `${side} is down on beat ${i + 1}`);
  }
});
