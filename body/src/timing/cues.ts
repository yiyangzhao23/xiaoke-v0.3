// What the parts of her are doing, and from when until when: one cue is one thing
// that one part does, and a channel holds all the cues of that part.
import type { Feel } from "../score/index.ts";

// One part of her that is doing something, for a time.
export type Cue<T> = {
  id: number;
  value: T;
  feel: Feel;
  from: number;
  until: number;
  travel?: number; // when the arrival has to be on a beat
};
// No cue is this one, so what a part does is looked up again.
export const anew = {} as Cue<never>;
export class Channel<T> {
  private cues: Cue<T>[] = [];
  private ended: (cue: Cue<T>, cut: boolean) => void;
  // All that is to come, in its order.
  all(t: number): Cue<T>[] {
    return this.cues.filter((c) => c.until > t).sort((a, b) => a.from - b.from);
  }
  constructor(ended: (cue: Cue<T>, cut: boolean) => void) {
    this.ended = ended;
  }
  // What comes later covers what is there, from the moment it begins.
  get last(): Cue<T> | undefined {
    return this.cues.at(-1);
  }
  put(cue: Cue<T>): void {
    this.cues = this.cues.filter((c) => {
      if (c.id === cue.id || c.until <= cue.from) return true;
      if (c.from < cue.from) {
        c.until = cue.from;
        return true;
      }
      this.ended(c, true);
      return false;
    });
    this.cues.push(cue);
  }
  // What it does at this moment. What is over is told, and dropped.
  now(t: number): Cue<T> | undefined {
    for (const c of this.cues.filter((c) => c.until <= t)) {
      this.cues.splice(this.cues.indexOf(c), 1);
      this.ended(c, false);
    }
    return this.cues.filter((c) => c.from <= t && c.until > t).at(-1);
  }
  // Everything ends now, softly.
  stop(t: number): void {
    for (const c of this.cues) this.ended(c, c.from > t || c.until > t + 0.3);
    this.cues = [];
  }
  // What is there and is asked for again goes on until a later time.
  hold(t: number, until: number, value: T): boolean {
    const c = this.cues.find((c) => c.from <= t && c.until > t);
    if (c?.value !== value) return false;
    c.until = Math.max(c.until, until);
    return true;
  }
  // What other lines have put here ends at a time.
  end(t: number, but: number): void {
    for (const c of this.cues)
      if (c.id !== but) c.until = Math.min(c.until, Math.max(t, c.from));
  }
}
