// The page's sound worklet (page/src/sound/worklet.js) by itself, without a
// browser: whole clauses, streaming clauses that wait for synthesis, lengths
// that arrive late, and stop.
//
//   node checks/audio.mjs
import assert from "node:assert/strict";
let Output, Capture;
const posted = [];
globalThis.sampleRate = 24000;
globalThis.AudioWorkletProcessor = class {
  port = { postMessage: (m) => posted.push(m) };
};
globalThis.registerProcessor = (name, p) => {
  if (name === "clause-output") Output = p;
  else Capture = p;
};
await import(
  process.env.PRODUCT_AUDIO
    ? new URL(process.env.PRODUCT_AUDIO, "file://" + process.cwd() + "/").href
    : "../page/src/sound/worklet.js"
);
const tone = (n, v = 0.5) => new Float32Array(n).fill(v);
const id = { turn: 1 };
function make() {
  const p = new Output();
  posted.length = 0;
  const send = (data) => p.port.onmessage({ data });
  const out = [[new Float32Array(128)]];
  const run = (quanta) => {
    const got = [];
    for (let q = 0; q < quanta; q++) {
      out[0][0].fill(0);
      p.process([], out);
      got.push(...out[0][0]);
    }
    return got;
  };
  return { p, send, run };
}
const cursors = (clause) =>
  posted.filter((m) => m.type === "cursor" && m.clause === clause);

// A whole clause plays and reports its full length once, then the next.
{
  const { send, run } = make();
  send({ type: "play", ...id, clause: 0, audio: tone(200) });
  send({ type: "play", ...id, clause: 1, audio: tone(100, 0.25) });
  const got = run(4);
  assert.equal(cursors(0).at(-1).samples, 200);
  assert.equal(got[199], 0.5);
  assert.equal(got[256], 0.25); // clause 1 starts on the next quantum
  assert.equal(cursors(1).at(-1).samples, 100);
}

// A streaming clause waits, silent, for more; it ends only at its length.
{
  const { send, run } = make();
  send({ type: "play", ...id, clause: 0, audio: tone(200), open: true });
  send({ type: "play", ...id, clause: 1, audio: tone(50, 0.25) });
  let got = run(4);
  assert.ok(
    got.slice(200).every((v) => v === 0),
    "silence while waiting",
  );
  assert.ok(cursors(1).length === 0, "the next clause waited");
  assert.ok(!cursors(0).some((c) => c.samples > 200));
  const starved = posted.filter((m) => m.type === "cursor").at(-1)?.starved;
  send({ type: "more", ...id, clause: 0, audio: tone(100, 0.75) });
  send({ type: "length", ...id, clause: 0, samples: 300 });
  got = run(6);
  assert.equal(got[0], 0.75);
  assert.equal(cursors(0).at(-1).samples, 300);
  assert.equal(cursors(1).at(-1).samples, 50);
  assert.ok(cursors(0).at(-1).starved >= 1 && (starved ?? 1) >= 0);
}

// A length that arrives after every sample played ends the clause then.
{
  const { send, run } = make();
  send({ type: "play", ...id, clause: 0, audio: tone(128), open: true });
  run(3);
  assert.ok(!cursors(0).some((c) => c.samples === 128 && c.final));
  const before = cursors(0).length;
  send({ type: "length", ...id, clause: 0, samples: 128 });
  run(1);
  assert.equal(cursors(0).length, before + 1);
  assert.equal(cursors(0).at(-1).samples, 128);
}

// Chunks for another turn are ignored; stop reports and clears.
{
  const { p, send, run } = make();
  send({ type: "play", ...id, clause: 0, audio: tone(64), open: true });
  send({ type: "more", turn: 2, clause: 0, audio: tone(64) });
  run(2);
  assert.ok(!cursors(0).some((c) => c.samples > 64));
  send({ type: "stop" });
  assert.equal(p.queue.length, 0);
  assert.equal(cursors(0).at(-1).samples, 64);
}
// Cut off, her voice fades within 100 ms without a jump, then is silent, and
// the next turn is heard after it.
{
  const { send, run } = make();
  send({ type: "play", ...id, clause: 0, audio: tone(24000), open: false });
  run(4);
  send({ type: "stop" });
  send({ type: "stop" });
  const after = run(30);
  for (let k = 1; k < after.length; k++)
    assert.ok(Math.abs(after[k] - after[k - 1]) < 0.01, `jump at ${k}`);
  assert.ok(after[0] > 0.45);
  assert.ok(after.slice(2400).every((v) => v === 0));
  send({ type: "play", ...id, turn: 2, clause: 0, audio: tone(128) });
  assert.equal(run(1)[0], 0.5);
}
// Skipped lead-in counts as presented: the clause ends at skip + audio.
{
  const { send, run } = make();
  send({ type: "play", ...id, clause: 0, audio: tone(60), skip: 100 });
  const got = run(2);
  assert.equal(got[0], 0.5);
  assert.equal(cursors(0).at(-1).samples, 160);
  send({
    type: "play",
    ...id,
    clause: 1,
    audio: tone(60),
    open: true,
    skip: 40,
  });
  send({ type: "length", ...id, clause: 1, samples: 100 });
  run(2);
  assert.equal(cursors(1).at(-1).samples, 100);
}
// The microphone keeps sending 40 ms batches. A batch's buffer is really
// transferred, as a browser does, so the processor cannot use it again.
{
  globalThis.sampleRate = 24000;
  const p = new Capture();
  const batches = [];
  p.port.postMessage = (m, transfer) =>
    batches.push(structuredClone(m, { transfer }));
  for (let q = 0; q < 75; q++) assert.ok(p.process([[tone(128, 0.25)]]));
  assert.equal(batches.length, 10);
  for (const { pcm, level } of batches) {
    assert.equal(pcm.length, 960);
    assert.ok(pcm.every((v) => v === 8192));
    assert.ok(Math.abs(level - 0.25) < 1e-6);
  }
}
console.log("audio: ok");
