// The weight of her as mechanics alone: nothing may come from nowhere.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createTree } from "../src/weight/mechanics/index.ts";
import { chance } from "../src/maths/index.ts";

// A chain with two branches, parts of very different weight, on the move and turning.
function moving(seed = 3) {
  const next = chance(seed);
  const some = (k) => [0, 1, 2].map(() => k * (2 * next() - 1));
  const parts = [];
  const add = (parent, at, end, mass) => {
    const way = end.map((v, k) => v - at[k]);
    const long = Math.hypot(...way);
    const r = 0.05;
    parts.push({
      parent,
      at,
      mass,
      middle: way.map((v) => v / 2),
      axis: way.map((v) => v / long),
      along: (mass * r * r) / 2,
      across: mass * ((long * long) / 12 + (r * r) / 4),
    });
    return parts.length - 1;
  };
  const a = add(-1, [0, 1, 0], [0, 1.3, 0.02], 12);
  const b = add(a, [0, 1.3, 0.02], [0, 1.6, 0], 15);
  const c = add(b, [0.15, 1.55, 0], [0.4, 1.5, 0], 2);
  add(c, [0.4, 1.5, 0], [0.7, 1.5, 0.05], 0.3);
  add(a, [-0.1, 1, 0], [-0.1, 0.5, 0], 7);
  const tree = createTree(parts);
  some(1).forEach((v, k) => (tree.speed[k] = v));
  for (let i = 0; i < tree.n; i++)
    some(4).forEach((v, k) => (tree.spin[3 * i + k] = v));
  return tree;
}
const mass = 12 + 15 + 2 + 0.3 + 7;

test("left alone it keeps its energy and its swing", () => {
  for (const rate of [240, 1920]) {
    const tree = moving();
    const was = tree.holds();
    let most = 0;
    for (let k = 0; k < rate; k++) {
      tree.begin(1 / rate);
      tree.go();
      most = Math.max(most, tree.holds().energy - was.energy);
    }
    const is = tree.holds();
    assert.ok(most < 1e-3 * was.energy, `wins ${most} J`);
    assert.ok(Math.abs(is.push[0] - was.push[0]) < 1e-3 * mass);
    assert.ok(Math.abs(is.push[1] - was.push[1] + mass * 9.81) < 1e-3 * mass);
  }
});

test("springs of any stiffness only calm it", () => {
  for (const k of [10, 1e3, 1e6]) {
    const tree = moving();
    const h = 1 / 240;
    const was = tree.holds().energy;
    let most = -Infinity;
    let last = was;
    for (let t = 0; t < 240; t++) {
      tree.begin(h);
      // Every joint goes back to how it was at rest.
      for (let i = 1; i < tree.n; i++) {
        const p = tree.parent[i];
        const [x, y, z, w] = rel(tree.turnOf(i), tree.turnOf(p));
        const s = Math.hypot(x, y, z);
        const angle =
          s < 1e-9
            ? 2
            : (2 * Math.atan2(s, Math.abs(w)) * Math.sign(w || 1)) / s;
        const o = [0, 1, 2].map(
          (c) => tree.spin[3 * i + c] - tree.spin[3 * p + c],
        );
        const e = [x * angle, y * angle, z * angle];
        const d = k * 0.05;
        tree.bend(
          i,
          ...e.map((v, c) => -k * (v + h * o[c]) - d * o[c]),
          h * h * k + h * d,
        );
      }
      tree.go();
      const now = tree.holds().energy;
      most = Math.max(most, now - last);
      last = now;
    }
    // Its weight falls meanwhile, and that is won and lost alike.
    assert.ok(most < 1e-3 * was, `wins ${most} J in one step`);
    assert.ok(last < was);
  }
});
// The turn from q to p, as seen from outside.
function rel(p, q) {
  const [x, y, z, w] = [-q[0], -q[1], -q[2], q[3]];
  return [
    p[3] * x + p[0] * w + p[1] * z - p[2] * y,
    p[3] * y - p[0] * z + p[1] * w + p[2] * x,
    p[3] * z + p[0] * y - p[1] * x + p[2] * w,
    p[3] * w - p[0] * x - p[1] * y - p[2] * z,
  ];
}
