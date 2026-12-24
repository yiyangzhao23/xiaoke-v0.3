// Her body as mechanics alone: how much energy the simulation may add, and that the
// size of the steps does not matter. The mechanics without a body are in tree.test.mjs.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createFlesh } from "../src/weight/flesh.ts";
import { createMotion } from "../src/index.ts";
import { far, figure, impulse, live } from "./weighed.mjs";

test("during a fall the energy rises by less than 30 J from one frame to the next", () => {
  for (const [degrees, seed] of [
    [180, 7],
    [240, 9],
    [270, 1],
  ]) {
    let [was, wins, fell] = [undefined, 0, false];
    const each = ({ aim, flesh }) => {
      const falls = flesh.topples() && !aim.rests.lies;
      const is = flesh.inspect().tree.holds().energy;
      if (falls && was !== undefined) wins = Math.max(wins, is - was);
      was = falls ? is : undefined;
      fell ||= falls;
    };
    const disturb = ["spine", impulse(70, (degrees * Math.PI) / 180)];
    live([{ at: 0.3, disturb }], { seconds: 4, seed, each });
    // Her muscles hold her a little, no more.
    assert.ok(fell && wins < 30, `wins ${wins} J in one frame, falls: ${fell}`);
  }
});

// The parts of the body without muscles, 12 cm over the floor, turning so fast.
const parts = (spin) => {
  const flesh = createFlesh(figure);
  flesh.step(createMotion(figure, 83).frame(10), 1 / 60);
  const is = flesh.inspect();
  is.tree.at[1] += 0.12;
  is.tree.speed.fill(0);
  is.tree.spin.forEach(
    (_, i, all) => (all[i] = spin * Math.sin(1.17 * i + 0.8)),
  );
  return is;
};

test("without muscles the parts come to rest, and regain from their lowest energy less than 1% of what they began with", () => {
  for (const rate of [240, 480, 960])
    for (const spin of [0, 6]) {
      const { tree, down, meant, lies, floor } = parts(spin);
      lies.fill(1);
      for (const tie of down) tie.on = false;
      for (const m of meant) m.low = 0;
      const start = tree.holds().energy;
      let [low, wins, is] = [start, 0, start];
      for (let k = 0; k < 3 * rate; k++) {
        tree.begin(1 / rate);
        floor(1 / rate);
        tree.go();
        is = tree.holds().energy;
        assert.ok(Number.isFinite(is), `breaks after ${k / rate} s`);
        low = Math.min(low, is);
        wins = Math.max(wins, is - low);
      }
      // The floor gives a little, and gives a little back.
      assert.ok(wins < 0.01 * start, `wins ${wins} of ${start} J`);
      assert.ok(is < 0.1 * start);
    }
});

test("with nothing under them they keep their energy, the better the finer the steps", () => {
  const off = [240, 480, 960].map((rate) => {
    const { tree } = parts(8);
    const start = tree.holds().energy;
    let most = 0;
    for (let k = 0; k < 1.5 * rate; k++) {
      tree.begin(1 / rate);
      tree.go();
      most = Math.max(most, tree.holds().energy - start);
    }
    return most / start;
  });
  assert.ok(off[0] < 1e-3);
  assert.ok(off[1] < off[0] / 3 && off[2] < off[1] / 3);
});

test("finer steps give the same movement", () => {
  const goes = (rate) => {
    const motion = createMotion(figure, 83);
    const flesh = createFlesh(figure, rate);
    return [...Array(90)].map((_, k) => {
      if (k === 30) flesh.disturb("spine", [10, 0, 0]);
      flesh.step(motion.frame(k / 60), 1 / 60);
      return flesh.inspect().tree.whole().at;
    });
  };
  const [a, b, c] = [240, 480, 960].map(goes);
  const apart = (p, q) => Math.max(...p.map((v, k) => far(v, q[k])));
  assert.ok(apart(a, b) < 2e-3, `${apart(a, b)} m`);
  assert.ok(apart(b, c) < apart(a, b));
});
