// Runs her body with its weight, as the page does, for the tests of her balance.
import { createAlive, createMotion } from "../src/index.ts";
import { figure, stand } from "./watch.mjs";

export { figure, stand };
export const far = (a, b) => Math.hypot(...a.map((v, k) => v - b[k]));
// So many directions round about, level, in radians from her front to her left.
export const around = (n) => [...Array(n)].map((_, k) => (k * 2 * Math.PI) / n);
// An impulse in such a direction, in newton seconds.
export const impulse = (by, a) => [Math.sin(a) * by, 0, Math.cos(a) * by];

// The line at her waist, in newtons and newton metres. After an impulse it does
// nothing for so many seconds, so that it is her own balance that is seen.
const line = { force: 350, moment: 200 };
const away = 1.2;

// What happens comes at its time: { at, line }, a line that she is given,
// { at, disturb: [part, by] }, an impulse, or { at, call }. Each is told of every
// frame: t since it began, what she means (aim, and a its bones) and what is (b).
export function live(todo = [], { seconds = 5, seed = 1, each } = {}) {
  const motion = createMotion(figure, seed);
  const said = [];
  const help = { ...line };
  let aim;
  const alive = createAlive(
    figure,
    { ...motion, frame: (t) => (aim = motion.frame(t)) },
    { line: help, says: (what) => said.push(what) },
  );
  let t = 10;
  for (let i = 0; i < 60; i++) alive.frame((t += 1 / 60));
  const begun = t;
  const wait = [...todo];
  let back = Infinity;
  while (t - begun < seconds) {
    const since = t - begun;
    if (since >= back) Object.assign(help, line);
    while (wait.length && wait[0].at <= since) {
      const { line, disturb, call } = wait.shift();
      if (line) motion.play(line);
      if (disturb) {
        alive.flesh().disturb(...disturb);
        Object.assign(help, { force: 0, moment: 0 });
        back = since + away;
      }
      call?.(alive);
    }
    const is = alive.frame((t += 1 / 60));
    each?.({
      t: since,
      flesh: alive.flesh(),
      aim,
      a: stand(aim),
      b: stand(is),
    });
  }
  return { said };
}
