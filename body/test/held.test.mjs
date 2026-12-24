import assert from "node:assert/strict";
import test from "node:test";
import { createHeld } from "../src/three-vrm/index.ts";

const turn = [0, 0, 0, 1];
const seen = (held) =>
  held.object.children.filter((o) => o.visible).map((o) => o.position.x);

test("two of a kind are both seen, and none is made twice", () => {
  const held = createHeld();
  const left = { id: "marker", at: [-1, 1, 0], turn };
  const right = { id: "marker", at: [1, 1, 0], turn };
  held.show([left, right]);
  assert.deepEqual(seen(held), [-1, 1]);
  held.show([right]);
  assert.deepEqual(seen(held), [1]);
  held.show([left, right]);
  assert.deepEqual(seen(held), [-1, 1]);
  assert.equal(held.object.children.length, 2);
});
