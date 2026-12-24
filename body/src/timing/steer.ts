// Numbers on their way to a goal, there at a given time and at rest. The goal and
// the time may change on the way. For a way that simply fades out see glide.ts.

// The smoothest way to a goal, to be there at a time and at rest. Both may change
// while it goes: it goes on from where it is, as fast as it goes and speeds up.
export class Steer {
  private pace: number[];
  private push: number[];
  private last = -1e9;
  at: number[];
  constructor(at: number[]) {
    this.at = at;
    this.pace = at.map(() => 0);
    this.push = at.map(() => 0);
  }
  // At rest until then.
  leaves(t: number): void {
    this.last = t;
    this.pace.fill(0);
    this.push.fill(0);
  }
  // Where it is at t, on its way to be at the goal when it lands.
  to(goal: readonly number[], lands: number, t: number): number[] {
    const left = lands - this.last;
    const by = Math.min(left, t - this.last);
    if (by <= 0 && left > 0) return this.at;
    this.last = t;
    if (left - by < 1e-4) {
      this.pace.fill(0);
      this.push.fill(0);
      return (this.at = [...goal]);
    }
    const u = by / left;
    this.at = this.at.map((x, i) => {
      const [v, a] = [this.pace[i] * left, this.push[i] * left * left];
      const far = goal[i] - x;
      const c = 10 * far - 6 * v - 1.5 * a;
      const d = -15 * far + 8 * v + 1.5 * a;
      const e = 6 * far - 3 * v - 0.5 * a;
      this.pace[i] =
        (v + u * (a + u * (3 * c + u * (4 * d + u * 5 * e)))) / left;
      this.push[i] = (a + u * (6 * c + u * (12 * d + u * 20 * e))) / left ** 2;
      return x + u * (v + u * (a / 2 + u * (c + u * (d + u * e))));
    });
    return this.at;
  }
}
