// The beats of a movement: where a part of it is at a moment, how long all of it
// lasts, and how far a sum of movements may go.
import { ease } from "../maths/index.ts";
import type { Feel, Move } from "../score/index.ts";

// Sums of what is held and what moves stay within reach, without a stop.
export function within(
  v: number,
  [low, high]: readonly [number, number],
): number {
  const end = 1.15 * (v > 0 ? high : low);
  const u = v / end;
  return u <= 0.8 ? v : end * (1 - 0.2 * Math.exp((0.8 - u) / 0.2));
}

// One part of a movement at time t since it began: -1 to 1, or 0 to 1.
export function beat(
  move: Move,
  name: string,
  t: number,
  feel: Feel,
  vary: number,
): number {
  const part = move.parts[name];
  if (!part) return 0;
  const rate = move.rate * feel.speed ** 0.85;
  const phase = t * rate - part[1];
  if (phase <= 0 || phase >= move.times) return 0;
  const cycle = Math.floor(phase);
  const uneven = 1 + 0.16 * vary * Math.sin(cycle * 2.4 + vary * 9);
  if (move.pulse)
    return (
      part[0] * uneven * (0.5 - 0.5 * Math.cos(2 * Math.PI * (phase - cycle)))
    );
  const swell = ease(phase / 0.4) * ease((move.times - phase) / 0.45);
  return part[0] * uneven * swell * Math.sin(2 * Math.PI * phase);
}
// How long all of a movement lasts, in seconds.
export const lengthOf = (move: Move, feel: Feel): number =>
  move.times / (move.rate * feel.speed ** 0.85);
