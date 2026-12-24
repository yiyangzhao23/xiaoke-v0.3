// Numbers that leave one place and fade over to another in a given time (Glide).
// follow.ts makes of it a value that follows goals.
import { clamp, ease, mix } from "../maths/index.ts";

// Numbers that leave where they are, at the speed they have, and arrive on
// time. The goal may move meanwhile: only the distance to it is faded out.
/** How the way fades out. */
export type Fade = {
  beyond?: number; // how far past the goal it swings
  tail?: number; // how much of the way it takes slowly at the end, 0 to 0.7
  wait?: number; // seconds until it leaves
};
export class Glide {
  private from: number[];
  private pace: number[];
  private left = -1e9;
  private wait = 0;
  private lasts = 1;
  private beyond = 0;
  private tail = 0;
  constructor(n: number) {
    this.from = Array(n).fill(0);
    this.pace = Array(n).fill(0);
  }
  leave(
    from: number[],
    pace: number[],
    at: number,
    lasts: number,
    { beyond = 0, tail = 0, wait = 0 }: Fade = {},
  ): void {
    this.from = from;
    this.pace = pace;
    this.left = at;
    this.lasts = Math.max(0.02, lasts);
    this.beyond = beyond;
    this.tail = clamp(tail, 0, 0.7);
    this.wait = wait;
  }
  // 0 when it leaves, 1 when it is there.
  arrived(t: number): number {
    return ease((t - this.left - this.wait) / this.lasts);
  }
  // How far it still is from the goal.
  at(t: number): number[] {
    const since = t - this.left;
    if (since < this.wait)
      return this.from.map((x, i) => x + this.pace[i] * since);
    const u = (since - this.wait) / this.lasts;
    if (u >= 1.8) return this.from.map(() => 0);
    const over = clamp((u - 0.68) / 1.1, 0, 1);
    const e =
      mix(1 - ease(u), 1 - ease(u / 1.75), this.tail) -
      this.beyond * Math.sin(Math.PI * over) ** 2;
    // The speed it had is braked soon, however long the way is.
    const brake = Math.min(this.lasts, 0.3);
    const b = Math.min(1, (since - this.wait) / brake);
    const v = b - 6 * b ** 3 + 8 * b ** 4 - 3 * b ** 5;
    return this.from.map(
      (x, i) => (x + this.pace[i] * this.wait) * e + this.pace[i] * brake * v,
    );
  }
}
