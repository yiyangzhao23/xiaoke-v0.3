import assert from "node:assert/strict";
import { test } from "node:test";
import { rehearse, rehearsed } from "../src/index.ts";
import { figure } from "./watch.mjs";

const all = (r) => r.beats.flatMap((b) => b.faults).join();

test("a line that goes well has no faults, and says how she stands", () => {
  const r = rehearse(figure, { right: { at: "headTop" } });
  assert.match(r.beats.at(-1).stands, /右手在头顶/);
  assert.equal(all(r) + r.cannot, "");
});

test("what was not reached, what was too quick, what she does not know", () => {
  const far = rehearse(figure, { right: { at: [0, -2.6, 0.2] } });
  assert.match(far.beats.at(-1).stands, /还差\d+厘米/);
  const steps = ["left foot", "headTop", "left foot", "headTop"];
  const line = { bpm: 170, then: steps.map((at) => ({ right: { at } })) };
  assert.match(all(rehearse(figure, line)), /转得太快/);
  assert.match(rehearsed(rehearse(figure, { blah: 3 })), /做不了.*blah/);
});

test("a beat ends where a pose on it is there", () => {
  const line = { bpm: 120, then: [{ both: "up" }, { body: "hip left" }] };
  const { beats } = rehearse(figure, line);
  assert.deepEqual(
    beats.slice(0, 2).map((b) => b.to.toFixed(2)),
    ["0.50", "1.00"],
  );
});
