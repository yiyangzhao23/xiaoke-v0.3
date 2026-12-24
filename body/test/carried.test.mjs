// What carries her: down on the floor and up again, on her hands, with a step
// that saves her, and after a fall.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createMotion } from "../src/index.ts";
import { about, back, mul, sub, turned, unit } from "../src/maths/index.ts";
import { person } from "./person.mjs";
import { figure, stand, watch } from "./watch.mjs";

// Her knees stay together, down on the floor and up again. How far they are apart is
// measured sideways, as her hips are turned.
test("knees together, on the way down and up", () => {
  for (const body of ["crouch", "sit", "lie", "lie front", "lie left"]) {
    let widest = 0;
    const each = (_, now) => {
      const [left, right] = ["left", "right"].map((side) => {
        const way = sub(now[side + "LowerLeg"].p, now[side + "UpperLeg"].p);
        return Math.asin(unit(turned(back(now.hips.q), way))[0]);
      });
      widest = Math.max(widest, ((left - right) * 180) / Math.PI);
    };
    const up = { at: 4, line: { body: "stand" } };
    watch([{ at: 0, line: { body } }, up], { seconds: 7, each });
    assert.ok(widest < 20, `${body}: ${widest} degrees`);
  }
});

test("when her weight goes too far, a foot is there in time, and she stays there", () => {
  const motion = createMotion(figure, 1);
  let t = 0;
  let at;
  const go = (until) => {
    while (t < until) at = stand(motion.frame((t += 1 / 60)));
  };
  go(1);
  const is = [at.hips.p[0], at.hips.p[2]];
  const going = { is, goes: [0.6, 0], from: is, soon: 0.33 };
  motion.is(going.is, going.goes);
  assert.ok(
    motion.caught({ side: "left", foot: [0.4, -0.04], left: 0.27, ...going }),
  );
  go(t + 0.29);
  const foot = at.leftFoot.p;
  assert.ok(Math.hypot(foot[0] - 0.4, foot[2] + 0.04) < 0.01);
  assert.ok(foot[1] - figure.joint.leftFoot[1] < 0.01);
  go(t + 2);
  assert.ok(Math.hypot(at.leftFoot.p[0] - 0.4, at.leftFoot.p[2] + 0.04) < 0.01);
  assert.ok(at.rightFoot.p[0] > 0.15, "the other foot came along");
  assert.ok(at.hips.p[0] > at.rightFoot.p[0]);
  assert.ok(at.hips.p[0] < at.leftFoot.p[0]);
});

test("she lies down on every side and gets up again, on the floor and not in it", () => {
  for (const [line, lies] of [
    [{ body: "lie" }, "back"],
    [{ body: "lie left" }, "left"],
    [{ body: "lie right" }, "right"],
    [{ body: "lie front" }, "front"],
  ]) {
    const { motion, run } = person();
    run(1);
    motion.play(line);
    const frames = run(6);
    const down = frames.at(-1);
    assert.equal(down.rests.lies, lies);
    const at = stand(down);
    assert.ok(at.hips.p[1] < 0.2 * figure.joint.hips[1], `${lies}: hips down`);
    for (const f of frames)
      for (const [name, { p }] of Object.entries(stand(f)))
        assert.ok(p[1] > 0, `${lies}: ${name} is in the floor`);
    motion.play({ body: "stand" });
    const up = run(6).at(-1);
    assert.equal(up.rests.lies, undefined);
    assert.ok(stand(up).hips.p[1] > 0.95 * figure.joint.hips[1]);
  }
});

test("a hand that is put on the floor is there, however she was", () => {
  for (const before of ["stand", "kneel", "sit", "one knee"])
    for (const which of ["left", "right", "both"]) {
      const { motion, run } = person();
      motion.play({ body: before });
      run(3);
      motion.play({ [which]: { at: "floor" } });
      const at = run(5).at(-1);
      const want = which === "both" ? ["left", "right"] : [which];
      assert.deepEqual(at.rests.hands, want, `${before}, ${which}`);
    }
});

test("she gets up from wherever she fell", () => {
  for (const [q, lies] of [
    [about([1, 0, 0], -1.4), "back"],
    [about([1, 0, 0], 1.7), "front"],
    [about([0, 0, 1], -1.3), "left"],
    [about([0, 0, 1], 1.7), "right"],
  ]) {
    const { motion, run } = person();
    motion.play({ feet: "R L", bpm: 120, lasts: 9 });
    run(2);
    const p = [0.3, 0.12, -0.2];
    const turn = mul(about([0, 1, 0], 2), q);
    assert.deepEqual(motion.fell({ p, q: turn }), { lies });
    const [there] = run(0.02);
    const at = stand(there).hips.p;
    assert.ok(Math.hypot(at[0] - p[0], at[2] - p[2]) < 0.02, "there");
    motion.play({ body: "stand" });
    assert.ok(stand(run(8).at(-1)).hips.p[1] > 0.95 * figure.joint.hips[1]);
  }
});
