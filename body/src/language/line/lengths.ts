// How long steps last, and how often they come.
import { clamp } from "../../maths/index.ts";
import type { Step } from "../../score/index.ts";
import { number } from "../text/index.ts";

const most = 256; // steps in a line

// The same steps in so many seconds together, each in proportion to its own.
export function spread(steps: Step[], seconds: number): Step[] {
  const total = steps.reduce((n, s) => n + (s.seconds ?? 1), 0);
  return steps.map((s) => ({
    ...s,
    seconds: (seconds * (s.seconds ?? 1)) / total,
  }));
}
// From the first to the last and from the first again, until the time is over.
export function roundAndRound(steps: Step[], seconds: number): Step[] {
  const round = steps.map((s) => ({ ...s, seconds: s.seconds ?? 1.5 }));
  if (!round.some((s) => s.seconds > 0)) return steps;
  const out: Step[] = [];
  let left = seconds;
  for (let i = 0; left > 0.05 && i < most; i++) {
    const s = round[i % round.length];
    out.push({ ...s, seconds: Math.min(s.seconds, left) });
    left -= s.seconds;
  }
  return out;
}
// All of them as often as "repeat" says.
export function again(steps: Step[], repeat: unknown): Step[] {
  const times = clamp(Math.round(number(repeat) ?? 1), 1, 32);
  if (times === 1) return steps;
  return Array.from({ length: times }, () => steps)
    .flat()
    .slice(0, most);
}
