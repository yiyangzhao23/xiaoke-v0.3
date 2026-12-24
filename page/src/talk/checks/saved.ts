// For the checks: saved sound that takes the same way as the microphone's.
import type { Shared } from "../shared.ts";
import type { Turns } from "../turn/index.ts";

export type Saved = {
  /**
   * Opens a turn, sends the sound and gives the number of the turn. paced sends
   * one 40 ms packet every 40 ms, as a microphone would; seen.sending resolves
   * when the last one is out.
   */
  hold(samples: Int16Array, rate: number, paced?: boolean): Promise<number>;
  /** Letting go of the button. */
  release(n: number): void;
};

/** packet sends some sound of a turn. */
export function createSaved(
  { send, output, seen }: Shared,
  turns: Turns,
  packet: (n: number, samples: Int16Array) => void,
): Saved {
  return {
    async hold(samples, rate, paced = false) {
      await output.audio();
      const { n } = turns.begin();
      send({ type: "talk", turn: n, rate });
      const step = rate / 25;
      const part = (i: number) =>
        packet(n, samples.subarray(i, Math.min(samples.length, i + step)));
      if (!paced) {
        for (let i = 0; i < samples.length; i += step) part(i);
        seen.sending = Promise.resolve();
        return n;
      }
      seen.sending = (async () => {
        const t0 = performance.now();
        for (let k = 0, i = 0; i < samples.length; k++, i += step) {
          const wait = t0 + 40 * (k + 1) - performance.now();
          if (wait > 0) await new Promise((r) => setTimeout(r, wait));
          part(i);
        }
      })();
      return n;
    },
    release: (n) => send({ type: "endpoint", turn: n }),
  };
}
