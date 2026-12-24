// Runs her body without drawing it and looks for what is plainly wrong: a
// hand inside her, a joint that jumps, a foot that slides.
import { readFileSync } from "node:fs";
import { createMotion } from "../src/index.ts";
import { bonesIn } from "../src/rehearsal/skeleton.ts";
import { createFaults } from "../src/rehearsal/faults.ts";

export const figure = JSON.parse(
  readFileSync(new URL("./figure.json", import.meta.url)),
);
export const stand = (frame) => bonesIn(figure, frame);
// Plays lines at their times and gives the worst that happened.
export function watch(
  lines,
  { seconds = 4, seed = 1, rate = 60, each, things } = {},
) {
  const motion = createMotion(figure, seed, things);
  let t = 10;
  for (let i = 0; i < 60; i++) motion.frame((t += 1 / rate));
  const begun = t;
  const worst = { inside: 0, where: "", jump: 0, joint: "", slide: 0 };
  const faults = createFaults(figure, motion);
  const waiting = [...lines];
  while (t - begun < seconds) {
    while (waiting.length && waiting[0].at <= t - begun)
      motion.play(waiting.shift().line);
    const frame = motion.frame((t += 1 / rate));
    const now = stand(frame);
    const { inside, slide, quick } = faults(frame, now, 1 / rate);
    const at = ` at ${(t - begun).toFixed(2)}`;
    if (inside.deep > worst.inside)
      Object.assign(worst, {
        inside: inside.deep,
        where: `${inside.side} in ${inside.on}${at}`,
      });
    if (slide.far > worst.slide)
      Object.assign(worst, { slide: slide.far, foot: slide.side + at });
    if (quick.turn > worst.jump)
      Object.assign(worst, { jump: quick.turn, joint: quick.joint + at });
    each?.(t - begun, now, motion, frame);
  }
  return worst;
}

// What nobody should see: a hand in her, a joint that leaps, a foot that slides.
export const wrong = ({ inside, jump, slide }) =>
  inside > 0.01 || jump * (180 / Math.PI) > 1200 || slide > 0.005;
