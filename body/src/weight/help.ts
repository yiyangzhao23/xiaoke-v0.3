// How much the line at her waist helps her. It holds her where she means to
// be. When her weight goes too far and she falls it gives way, and a moment after
// she lies still it comes back. What it does is in forces/waist.ts.
import type { Line } from "./forces/index.ts";

// Newtons, and newton metres, while she is on her feet.
export const strong: Line = { force: 350, moment: 200 };
const waits = 0.9; // seconds until it begins to come back
const comes = 0.5; // and how long that takes, about

export type Help = {
  slacken(much: number): void; // so much of it gives way at least, 0 to 1
  returns(): void; // it begins to come back at once
  // Once a frame: how much it may pull. More is by how much it has to be stronger,
  // where nothing in what she means says how her weight is carried.
  after(seconds: number, more: number): Line;
};

// A line that is so strong when nothing has given way.
export function createHelp(line: Line): Help {
  let gives = 0; // how much of it has given way, 0 to 1
  let since = 0; // seconds
  return {
    slacken(much) {
      gives = Math.max(gives, Math.min(1, much));
      since = 0;
    },
    returns() {
      since = waits;
    },
    after(seconds, more) {
      since += seconds;
      if (since > waits) gives *= Math.exp(-seconds / comes);
      const left = (1 - gives) ** 2 * (1 + more);
      return { force: line.force * left, moment: line.moment * left };
    },
  };
}
