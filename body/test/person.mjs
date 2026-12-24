// A character for a test: run gives the frames of so many seconds.
import { createMotion } from "../src/index.ts";
import { figure } from "./watch.mjs";

export function person(seed = 1) {
  const motion = createMotion(figure, seed);
  let t = 0;
  const run = (seconds) =>
    Array.from({ length: Math.ceil(seconds * 60) }, () =>
      motion.frame((t += 1 / 60)),
    );
  return { motion, run };
}
