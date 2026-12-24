// What her feet can carry, worked out exactly.
import assert from "node:assert/strict";
import { test } from "node:test";
import { nearestOn, shared } from "../src/figure/index.ts";
import { chance } from "../src/maths/index.ts";

test("points share a load so that they hold it where it acts, and none pulls", () => {
  const next = chance(5);
  for (let k = 0; k < 400; k++) {
    const points = [...Array(1 + (k % 10))].map(() => [next(), next()]);
    const p = [1.6 * next() - 0.3, 1.6 * next() - 0.3];
    const near = nearestOn(points, p);
    const share = shared(
      points,
      points.map(() => 1),
      p,
    );
    const sum = share.reduce((a, b) => a + b, 0);
    const at = [0, 1].map((c) =>
      share.reduce((s, v, i) => s + v * points[i][c], 0),
    );
    assert.ok(Math.abs(sum - 1) < 1e-9);
    assert.ok(share.every((s) => s >= 0));
    const off = Math.hypot(at[0] - near[0], at[1] - near[1]);
    assert.ok(off < 2e-3, `${points.length} points, off by ${off}`);
    // No other mixture of the points is nearer.
    for (let t = 0; t < 30; t++) {
      const w = points.map(() => next() ** 4);
      const all = w.reduce((a, b) => a + b, 0);
      const q = [0, 1].map((c) =>
        w.reduce((s, v, i) => s + (v / all) * points[i][c], 0),
      );
      assert.ok(
        Math.hypot(q[0] - p[0], q[1] - p[1]) >=
          Math.hypot(near[0] - p[0], near[1] - p[1]) - 1e-9,
      );
    }
  }
});
