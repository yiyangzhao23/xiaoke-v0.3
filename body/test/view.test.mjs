// The player's view, by words in a line: from which side of her, at what of
// her, how near; and as it was.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createMotion, eyesOf } from "../src/index.ts";
import figure from "./figure.json" with { type: "json" };

const window = { wide: 1280, high: 800, top: 76, foot: 172, words: 32 };
const half = Math.tan((19 * Math.PI) / 180);
function player() {
  const motion = createMotion(figure, 1);
  let t = 0;
  let frame;
  const go = (seconds) => {
    for (const end = t + seconds; t < end; t += 1 / 30) {
      const p = frame?.picture;
      const eyes = p
        ? eyesOf(p, window.high / (2 * half * p.scale))
        : undefined;
      motion.watch(eyes ?? [0, 1, 4], { ...window, tall: 1.8, broad: 1 });
      frame = motion.frame(t);
    }
    return frame;
  };
  go(1);
  return {
    say(line, seconds = 3) {
      const said = motion.play(line);
      assert.deepEqual(said.ignored, [], JSON.stringify(line));
      return go(seconds);
    },
    motion,
    go,
  };
}
const off = (a, b) => Math.abs(((((a - b) % 360) + 540) % 360) - 180);
// How high in the window a height at the middle of the picture is, from below.
const at = ({ picture: { scale, at, pitch } }, y) =>
  400 + (y - at[1]) * scale * Math.cos((pitch * Math.PI) / 180);

test("from a side of her, whichever way she faces", () => {
  const { say } = player();
  assert.ok(off(say({ view: "left" }).picture.yaw, 90) < 2);
  assert.ok(off(say({ view: "behind" }).picture.yaw, 180) < 2);
  say({ body: "turn 90" });
  const f = say({ view: "front" });
  assert.ok(off(f.picture.yaw, f.ground[2]) < 2);
  assert.ok(off(say({ view: "right" }).picture.yaw, f.ground[2] - 90) < 2);
});

test("nearer and farther, and from above", () => {
  const { say, go } = player();
  const first = go(1).picture.scale;
  const near = say({ view: "closer" }).picture.scale;
  assert.ok(near > 1.1 * first, `${first}, ${near}`);
  assert.ok(say({ view: "closer x2" }).picture.scale > 1.1 * near);
  assert.ok(say({ view: "farther x3" }).picture.scale < near);
  assert.ok(Math.abs(say({ view: "above" }).picture.pitch - 45) < 2);
});

test("at a part of her, which is then in the middle", () => {
  const { say } = player();
  const feet = say({ view: "feet" });
  assert.ok(Math.abs(at(feet, 0.05) - (204 + 262)) < 60, `${at(feet, 0.05)}`);
  assert.ok(feet.picture.pitch > 25, "not from the floor");
  assert.ok(feet.picture.scale > 500);
  const face = say({ view: "face, side" });
  assert.ok(face.picture.pitch < 2, "from above was for her feet");
  assert.ok(face.picture.at[1] > 1.2);
  assert.ok(off(Math.abs(face.picture.yaw), 90) < 2);
  const whole = say({ view: "whole" });
  assert.ok(whole.picture.scale < 0.6 * face.picture.scale);
});

test("as it was, after words and after a hand", () => {
  const { say, go, motion } = player();
  const first = go(1).picture;
  say({ view: "feet, closer" });
  motion.turnView(40, 10);
  go(1);
  const again = say({ view: "usual" }, 5).picture;
  assert.ok(Math.abs(again.scale / first.scale - 1) < 0.05);
  assert.ok(off(again.yaw, 0) < 2 && again.pitch < 1);
});

test("when she is down, the player looks down at her, wherever the view is taken", () => {
  const { say, go, motion } = player();
  assert.ok(say({ body: "sit" }).picture.pitch > 20);
  motion.turnView(30, -60);
  assert.ok(go(1).picture.pitch > 20);
  say({ view: "usual", body: "stand" }, 9);
  assert.ok(go(0.1).picture.pitch < 2);
});
