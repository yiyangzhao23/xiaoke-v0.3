// A value on a known way that is changed for another way: it goes over to the new
// one quickly and without a jump. For single goals see follow.ts.

// A way that is known at every moment, and may be changed for another one: she gets
// to the new one as fast as she can, not at once.
export class Settle {
  private off: number[];
  private pace: number[];
  private last?: { at: number[]; rate: number[] };
  private quick: number;
  constructor(n: number, quick: number) {
    this.quick = quick;
    this.off = Array(n).fill(0);
    this.pace = Array(n).fill(0);
  }
  // It is there now and goes so fast, whatever was planned.
  start(at: number[], rate: number[]): void {
    this.last = { at, rate };
  }
  // The value now: where the way is and how fast it goes there, and whether it is
  // another way than a moment ago.
  at(goal: number[], rate: number[], changed: boolean, dt: number): number[] {
    const { quick, last } = this;
    if (changed && last) {
      this.off = goal.map((g, i) => last.at[i] + last.rate[i] * dt - g);
      this.pace = rate.map((v, i) => last.rate[i] - v);
    } else {
      const fade = Math.exp(-quick * dt);
      this.off = this.off.map((x, i) => {
        const drive = this.pace[i] + quick * x;
        this.pace[i] = (this.pace[i] - quick * drive * dt) * fade;
        return (x + drive * dt) * fade;
      });
    }
    const at = goal.map((g, i) => g + this.off[i]);
    this.last = { at, rate: rate.map((v, i) => v + this.pace[i]) };
    return at;
  }
}
