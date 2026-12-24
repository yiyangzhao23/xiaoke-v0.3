// What she has in her hands: she draws on her board, and a thing goes with her hand.
import assert from "node:assert/strict";
import { test } from "node:test";
import { back, sub, turned } from "../src/maths/index.ts";
import { person } from "./person.mjs";
import { stand } from "./watch.mjs";

const smile =
  "<circle cx='50' cy='50' r='35'/><path d='M35 40L36 41'/><path d='M35 60Q50 75 65 60'/>";
// Where the point of the pen is above the page, and how near her fingers are to it.
function overPage(frame) {
  const [board, pen] = ["board", "marker"].map((id) =>
    frame.held.find((h) => h.id === id),
  );
  const high = (p) => turned(back(board.turn), sub(p, board.at))[2];
  const hand = Object.entries(stand(frame)).filter(([n]) =>
    /^right(Hand|Thumb|Index|Middle|Ring|Little)/.test(n),
  );
  return {
    pen: high(pen.at),
    hand: Math.min(...hand.map(([, { p }]) => high(p))),
  };
}

test("she draws for herself, stroke by stroke, and then turns it to the viewer", () => {
  const { motion, run } = person();
  motion.watch([0, 1.5, 3]);
  run(1);
  const all = smile.split("/>").slice(0, 3);
  const line = (n) => ({
    draw: all
      .slice(0, n)
      .map((s) => s + "/>")
      .join(""),
  });
  motion.grows(line(1), true);
  const frames = run(4);
  motion.grows(line(2), true);
  frames.push(...run(2));
  const ink = (f) => f.held.find((h) => h.id === "board")?.page?.long ?? 0;
  const before = ink(frames.at(-1));
  motion.grows({ ...line(3), face: "smile" }, false);
  frames.push(...run(9));
  assert.ok(before > 0 && ink(frames.at(-1)) > before, "it grows");
  let last = 0;
  for (const f of frames) {
    const more = ink(f) - last;
    last = ink(f);
    if (more <= 0) continue;
    const { pen, hand } = overPage(f);
    assert.ok(Math.abs(pen - 0.005) < 0.012, `the pen is ${pen} off the page`);
    assert.ok(hand > 0, "her hand is in the board");
  }
  const board = frames.at(-1).held.find((h) => h.id === "board");
  assert.ok(turned(board.turn, [0, 0, 1])[2] > 0.9, "the viewer sees it");
  assert.equal(motion.holds().board.both, true);
});

test("she is told once when somebody sees what she draws", () => {
  const { motion, run } = person();
  motion.watch([0, 1.5, 3]);
  run(1);
  motion.play({ draw: smile });
  run(2.2);
  motion.watch([0.3, 1.8, -1.2]);
  run(1);
  const seen = motion.reports().filter((r) => r.what === "noticed");
  assert.equal(seen.length, 1);
});

test("a thing goes with the hand that has it, and is put away", () => {
  const { motion, run } = person();
  motion.play({ right: { holds: "light stick" }, left: { at: "hips" } });
  assert.equal(run(3).at(-1).held[0]?.id, "light stick");
  motion.play({ do: "wave" });
  for (const f of run(3)) {
    const palm = stand(f).rightHand.p;
    const far = Math.hypot(...sub(f.held[0].at, palm));
    assert.ok(far < 0.16, `it is ${far} from her hand`);
  }
  motion.play({ right: { holds: null } });
  assert.deepEqual(run(2).at(-1).held, []);
});

test("stopped while she draws, she takes the next line", () => {
  const { motion, run } = person();
  motion.play({ draw: smile });
  run(3);
  motion.stop();
  motion.play({ left: { at: "head" } });
  assert.ok(run(2).at(-1), "she goes on");
});
