// Things that fly, fall and roll, against what can be worked out by hand; and that
// they keep their distance from her.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createLooseThings } from "../src/index.ts";
import { figure } from "./watch.mjs";

const ball = (at) => ({
  ...{ id: "ball", name: "球", at, face: 0, size: [0.12, 0.12, 0.12] },
  ...{ hold: { at: [0, 0.06, 0] }, mass: 0.1 },
});
const cup = (at) => ({ ...ball(at), id: "cup", size: [0.12, 0.09, 0.08] });
const room = (...things) => ({ floor: { wide: 5, deep: 4 }, things });
const near = (a, b, within, what) =>
  assert.ok(Math.abs(a - b) <= within, `${what}: ${a}, not ${b}`);
// Lets it fly so fast, and goes on until it lies still or the time is over.
function flown(thing, v, { boxes = [], hers = [], seconds = 12 } = {}) {
  const loose = createLooseThings(room(thing), boxes);
  loose.hold(thing.id, [0, 0, 0]);
  loose.drop(thing.id, v);
  const way = [];
  for (let t = 0; t < seconds; t += 1 / 60) {
    loose.step(1 / 60, hers);
    way.push(loose.places()[0]);
    if (way.at(-1).rests) break;
  }
  return { way, last: way.at(-1), loose };
}

test("it falls as things fall, springs up less each time, and lies still", () => {
  const { way, last } = flown(ball([0, 1.5, 0]), [0, 0, 0]);
  const lands = way.findIndex(({ at }, i) => way[i + 1].at[1] > at[1]);
  near(lands / 60, Math.sqrt((2 * 1.5) / 9.81), 0.04, "seconds of falling");
  const top = Math.max(...way.slice(lands).map(({ at }) => at[1])) - 0.06;
  near(top, 1.5 * 0.62 ** 2, 0.04, "how high it comes again");
  assert.ok(last.rests);
  near(last.at[1], 0.06, 0.002, "on the floor");
});

test("a ball rolls on, a cup soon stops, both in the room", () => {
  const far = (thing) => flown(thing, [1.2, 0, 0]).last.at[0];
  near(far(ball([0, 0, 0])), 1.2 ** 2 / 2 / 0.45, 0.1, "the ball");
  near(far(cup([0, 0, 0])), 1.2 ** 2 / 2 / 5, 0.03, "the cup");
  const { way, last } = flown(ball([0, 1, 0]), [6, 1, 4]);
  for (const { at } of way) {
    assert.ok(Math.abs(at[0]) <= 2.45 && Math.abs(at[2]) <= 1.95);
    assert.ok(at[1] >= 0.059);
  }
  assert.ok(last.rests);
});

test("it rolls as far as it turns", () => {
  const { last } = flown(ball([0, 0, 0]), [0.4, 0, 0]);
  const [, , z, w] = last.turn;
  const angle = 2 * Math.atan2(-z, w);
  near(angle * 0.06, last.at[0], 0.01, "the way along its rim");
});

test("on a table it stays, and under it it rolls through", () => {
  const top = { at: [0, 0.38, 0], half: [0.45, 0.02, 0.3], turn: 30 };
  const on = flown(cup([0.1, 0.8, 0]), [0, 0, 0], { boxes: [top] }).last;
  near(on.at[1], 0.4 + 0.045, 0.003, "on the top");
  const under = flown(ball([-1, 0, 0]), [1.4, 0, 0], { boxes: [top] }).last;
  assert.ok(under.at[0] > 0.9, `${under.at}`);
  const leg = { at: [0, 0.2, 0], half: [0.03, 0.2, 0.03], turn: 0 };
  const back = flown(ball([-1, 0, 0]), [1.4, 0, 0], { boxes: [leg] }).last;
  assert.ok(back.at[0] < -0.08, `${back.at}`);
});

// Her joints in the T pose.
const hers = Object.values(figure.joint);
const apart = ({ at }) =>
  Math.min(...hers.map(([x, , z]) => Math.hypot(at[0] - x, at[2] - z)));

test("a thing that flies keeps its distance from her", () => {
  const { way, last } = flown(ball([0, 1.2, 1.5]), [0, 1.4, -4], { hers });
  assert.ok(last.rests);
  assert.ok(last.at[2] > 0.4, `${last.at}`);
  for (const now of way) assert.ok(apart(now) > 0.4, `${now.at}`);
});

test("a thing that is held keeps its distance from her too", () => {
  for (const [x, y] of [
    [0, 1],
    [0.1, 0.5],
    [-0.4, 1.3],
  ]) {
    const loose = createLooseThings(room(ball([0, 0, 1.5])), []);
    for (let i = 0; i < 240; i++) {
      loose.hold("ball", [x, y, 1.5 - i / 80]);
      loose.step(1 / 60, hers);
      assert.ok(apart(loose.places()[0]) > 0.4);
    }
  }
});

test("a thing behind her is not taken through her", () => {
  const loose = createLooseThings(room(ball([0, 0.9, -1])), []);
  const sight = { from: [0, 0.96, 4], way: [0, 0, -1] };
  assert.equal(loose.under(sight)?.id, "ball");
  assert.equal(loose.under(sight, hers), undefined);
  const before = createLooseThings(room(ball([0, 0.9, 1])), []);
  assert.equal(before.under(sight, hers)?.id, "ball");
});

test("what a hand has follows it, and flies on when it lets go", () => {
  const loose = createLooseThings(room(ball([0, 0, 0])), []);
  for (let i = 0; i < 60; i++) {
    loose.hold("ball", [i / 60, 1, 0]);
    loose.step(1 / 60);
  }
  const [{ at }] = loose.places();
  near(at[0], 1 - 1 / 14, 0.04, "a little behind the hand");
  near(at[1], 1, 0.01, "as high as the hand");
  loose.drop("ball");
  for (let i = 0; i < 15; i++) loose.step(1 / 60);
  assert.ok(loose.places()[0].at[0] > at[0] + 0.2);
});
