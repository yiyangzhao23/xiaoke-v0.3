// A value whose goal may jump, while the value never does. The way it takes there
// is that of glide.ts.
import { type Fade, Glide } from "./glide.ts";

// A value that follows goals which may jump, and never jumps itself.
export class Follow {
  value: number[];
  private rate: number[];
  private goal: number[];
  private glide: Glide;
  private last = -1;
  // What a movement adds on top at the moment, and how fast that changes.
  private extra: number[];
  private extraRate: number[];
  constructor(goal: number[]) {
    this.value = [...goal];
    this.goal = [...goal];
    this.rate = goal.map(() => 0);
    this.extra = goal.map(() => 0);
    this.extraRate = goal.map(() => 0);
    this.glide = new Glide(goal.length);
  }
  // It goes to a new goal from here, in so many seconds.
  aim(goal: number[], now: number, lasts: number, how?: Fade): void {
    this.value = this.value.map((v, i) => v + this.extra[i]);
    this.glide.leave(
      this.value.map((v, i) => v - goal[i]),
      this.rate.map((v, i) => v + this.extraRate[i]),
      now,
      lasts,
      how,
    );
    this.goal = goal;
    this.extra = goal.map(() => 0);
    this.extraRate = goal.map(() => 0);
  }
  // Where it will be, if nothing else is asked of it.
  then(t: number): number[] {
    const offset = this.glide.at(t);
    return this.goal.map((g, i) => g + offset[i]);
  }
  // The value with a movement on top of it.
  with(extra: number[], dt: number): number[] {
    this.extraRate = extra.map((v, i) =>
      dt > 1e-5 ? (v - this.extra[i]) / dt : 0,
    );
    this.extra = extra;
    return this.value.map((v, i) => v + extra[i]);
  }
  // The value at this moment.
  at(now: number): number[] {
    const offset = this.glide.at(now);
    const next = this.goal.map((g, i) => g + offset[i]);
    const dt = now - this.last;
    if (this.last >= 0 && dt > 1e-5)
      this.rate = next.map((v, i) => (v - this.value[i]) / dt);
    this.last = now;
    return (this.value = next);
  }
}
