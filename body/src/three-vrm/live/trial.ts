// A line that she only tries, for a picture of it: the player goes on seeing her
// as she is.
import type { Figure } from "../../figure/index.ts";
import { back, degree, mul, size, unspin } from "../../maths/index.ts";
import { createMotion, type Frame } from "../../motion/index.ts";
import type { Worn } from "../../wears/index.ts";

/** Takes a pose on the model, and says where she stands in it. */
export type Taken = () => Frame["ground"] | undefined;
export type Trial = {
  poses: Taken[];
  resume: Taken; // puts her back to where she is, after each of them
  done(): void;
  cannot: string[]; // what of the line her body could not do
};

/**
 * Lets the page do something else. A timer would wait long in a page that is
 * covered by a game.
 */
export const pause = (): Promise<void> =>
  new Promise<void>((done) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      done();
    };
    port2.postMessage(0);
  });
// Whether two moments show her the same way: no joint is turned by more than
// she sways by herself.
const alike = (a: Frame, b: Frame) =>
  Object.keys(a.bones).every(
    (n) => size(unspin(mul(back(a.bones[n]), b.bones[n]))) < 9 * degree,
  );

/** Up to four moments of it that look different. */
export async function momentsOf(
  line: unknown,
  { figure, things }: { figure: Figure; things: Worn[] },
): Promise<{ frames: Frame[]; cannot: string[] }> {
  const trial = createMotion(figure, 3, things);
  const step = 1 / 30;
  let t = 0;
  let rested = performance.now();
  while (t < 0.6) trial.frame((t += step));
  const begun = t;
  const { seconds } = trial.play(line);
  const kept: Frame[] = [];
  const until = begun + Math.min(8, Math.max(1.1, seconds));
  for (let next = begun + 0.9; t < until && kept.length < 4; ) {
    const frame = trial.frame((t += step));
    if (performance.now() - rested > 5) {
      await pause(); // she herself moves on meanwhile
      rested = performance.now();
    }
    if (t < next) continue;
    next = t + 0.23;
    if (!kept.some((k) => alike(k, frame))) kept.push(frame);
  }
  const cannot = trial
    .reports()
    .flatMap((r) => (r.what === "cannot" && r.why ? [r.why] : []));
  return { frames: kept.map(finished), cannot };
}

// With all of a drawing on the page, there and then.
const finished = (frame: Frame): Frame => ({
  ...frame,
  held: frame.held.map((h) =>
    h.page ? { ...h, page: { ...h.page, long: Infinity } } : h,
  ),
});
