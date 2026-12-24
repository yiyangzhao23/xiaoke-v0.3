// Talks to the built product through Chromium's microphone, playing saved
// recordings, and prints what she heard and said and how long she took.
//
//   node checks/voice.mjs URL_FILE hands|hold N RECORDING.wav...
//
// URL_FILE is what xiaoke -url-file writes. "hands" switches hands-free on
// and leaves the page alone; "hold" holds the button from just before each
// recording to just after. Every other gap has a bang in it. The figure is
// from the last loud sound of the recording, as the page hears it, to the
// first loud sample of her voice in the output. She is drawn only with
// DRAW set; PICTURES, a comma-separated list, shares a window that shows
// one of these for each recording, in place of the browser's own dialogue.
// Then she takes the picture along, and "look" is the time to the first sound
// of her saying so. FLAGS adds browser switches, such as those for a real GPU.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright";
import { fakeMic, ready } from "./lib/browser.mjs";
import { press } from "./lib/player.mjs";
import { wavHead } from "./lib/wav.mjs";

const [urlFile, mode, count, ...recordings] = process.argv.slice(2);
const gap = Number(process.env.GAP ?? 9); // seconds between recordings
const rate = readFileSync(recordings[0]).readUInt32LE(24);
// A quiet room first: from nothing but zeros the page would try another microphone.
const pieces = [
  Int16Array.from({ length: 3 * rate }, () => 40 * Math.random() - 20),
];
const starts = [];
let total = pieces[0].length;
for (let i = 0; i < Number(count); i++) {
  const wav = readFileSync(recordings[i % recordings.length]);
  if (wav.readUInt32LE(24) !== rate)
    throw new Error("recordings differ in sample rate");
  const said = new Int16Array(
    wav.buffer.slice(wav.byteOffset + 44, wav.byteOffset + wav.length),
  );
  const rest = new Int16Array(gap * rate);
  if (i % 2)
    for (let k = 0; k < 0.06 * rate; k++)
      rest[Math.round((gap - 1.5) * rate) + k] = (Math.random() - 0.5) * 40000;
  starts.push({ from: total / rate, to: (total + said.length) / rate });
  pieces.push(said, rest);
  total += said.length + rest.length;
}
const dir = mkdtempSync(join(tmpdir(), "voice-"));
const file = join(dir, "mic.wav");
writeFileSync(
  file,
  Buffer.concat([
    wavHead(rate, 2 * total),
    ...pieces.map((p) => Buffer.from(p.buffer)),
  ]),
);

const browser = await chromium.launch({
  executablePath: process.env.PW_EXECUTABLE,
  args: [
    ...fakeMic,
    "--use-file-for-fake-audio-capture=" + file + "%noloop",
    "--autoplay-policy=no-user-gesture-required",
    ...(process.env.FLAGS?.split(" ") ?? []),
  ],
});
try {
  const page = await browser.newPage();
  const pictures = process.env.PICTURES?.split(",") ?? [];
  let nth = 0;
  await page.exposeFunction("shared", () =>
    readFileSync(pictures[nth % pictures.length]).toString("base64"),
  );
  if (pictures.length)
    await page.addInitScript(() => {
      navigator.mediaDevices.getDisplayMedia = async () => {
        const canvas = document.createElement("canvas");
        window.paint = async () => {
          const image = await createImageBitmap(
            new Blob([
              Uint8Array.from(atob(await window.shared()), (c) =>
                c.charCodeAt(0),
              ),
            ]),
          );
          canvas.width = image.width;
          canvas.height = image.height;
          canvas.getContext("2d").drawImage(image, 0, 0);
        };
        await window.paint();
        return canvas.captureStream(5);
      };
    });
  // The recording runs from the moment the microphone is given, which is well
  // before the page has tried it and calls it open.
  await page.addInitScript(() => {
    const devices = navigator.mediaDevices;
    const real = devices.getUserMedia.bind(devices);
    devices.getUserMedia = async (what) => {
      const stream = await real(what);
      window.given = performance.now();
      return stream;
    };
  });
  const turns = new Map();
  const at = (n) => turns.get(n) ?? turns.set(n, { said: "" }).get(n);
  page.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
  page.on("websocket", (ws) => {
    ws.on("framereceived", ({ payload }) => {
      if (typeof payload !== "string") return;
      const m = JSON.parse(payload);
      if (m.type === "transcript") {
        at(m.turn).heard = m.text;
        // Speech went on: the turn before was no answer.
        if (m.whole) at(m.turn - 1).joined = true;
      }
      if (m.type === "clause") at(m.turn).said += m.text;
      if (m.type === "error") at(m.turn).error = m.kind;
      if (m.type === "done") at(m.turn).reason = m.reason;
    });
  });
  await page.goto(readFileSync(urlFile, "utf8").trim());
  await ready(page, { draw: !!process.env.DRAW });
  if (process.env.DRAW) {
    const frames = await page.evaluate(
      () =>
        new Promise((done) => {
          let n = 0;
          const end = performance.now() + 5000;
          const tick = () =>
            performance.now() < end
              ? (n++, requestAnimationFrame(tick))
              : done(n / 5);
          requestAnimationFrame(tick);
        }),
    );
    console.log(`avatar on screen, ${frames} frames a second`);
  }
  const way = mode === "hands" ? "auto" : "hold";
  await page.evaluate((way) => {
    window.__xiaoke.press("set-talk", way);
    window.__xiaoke.press("set-playTalk", way);
  }, way);
  if (mode === "hands")
    await page.waitForFunction(() => window.__xiaoke.seen.micAt);
  else {
    // The first press only opens the microphone.
    await page.locator(".talk").hover();
    await page.mouse.down();
    await page.mouse.up();
  }
  if (pictures.length) await press(page, "play");
  await page.locator(".talk").hover();
  await page.waitForFunction(() => window.__xiaoke.seen.micAt);
  const begun =
    Date.now() - (await page.evaluate(() => performance.now() - window.given));
  const until = (s) =>
    new Promise((r) =>
      setTimeout(r, Math.max(0, begun + 1000 * s - Date.now())),
    );
  if (mode === "hold")
    for (const s of starts) {
      if (pictures.length) {
        await until(s.from - 3);
        await page.evaluate(() => window.paint());
      }
      await until(s.from - 0.3);
      await page.mouse.down();
      await until(s.to + 0.25);
      await page.mouse.up();
      nth++;
    }
  await until(total / rate);
  const [waits, looks, logs] = await page.evaluate(() => [
    window.__xiaoke.seen.waits,
    window.__xiaoke.seen.looks,
    window.__xiaoke.seen.logs,
  ]);
  const ends = logs
    .map((l) => /^speech ended (\d+) ms/.exec(l)?.[1])
    .filter(Boolean)
    .map(Number)
    .sort((a, b) => a - b);
  if (ends.length)
    console.log(
      `end of speech noticed after ${ends[ends.length >> 1]} ms in the middle, ${ends.at(-1)} at most`,
    );
  const times = [];
  for (const [n, t] of [...turns].sort((a, b) => a[0] - b[0])) {
    const ms = waits.find((w) => w.turn === n)?.ms;
    if (ms !== undefined && !t.joined) times.push(ms);
    const look = looks.find((w) => w.turn === n)?.ms;
    console.log(
      n,
      look === undefined ? "" : `look ${Math.round(look)} ms,`,
      ms === undefined ? "silent" : Math.round(ms) + " ms",
      "|",
      t.heard ?? "",
      "|",
      t.said,
      t.error ?? "",
      t.reason ?? "",
    );
  }
  times.sort((a, b) => a - b);
  console.log(
    `${mode}: ${count} recordings, ${turns.size} turns, ${times.length} answered aloud; middle ${Math.round(times[times.length >> 1])} ms, slowest ${Math.round(times.at(-1))} ms`,
  );
} finally {
  await browser.close();
  rmSync(dir, { recursive: true });
}
