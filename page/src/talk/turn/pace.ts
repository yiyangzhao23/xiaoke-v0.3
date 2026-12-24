// How fast she speaks, learnt from finished clauses: her body is told how long
// words take before their sound is there.

export type Pace = {
  /** This text took so many samples. */
  learn(text: string | undefined, samples: number): void;
  /** How long that will take, in seconds; undefined for no words. */
  lasts(words: string): number | undefined;
};

const lettersOf = (text: string) => [...text].length;

/** Begins with what is usual for her. */
export function createPace(): Pace {
  let secondsPerChar = 0.22;
  return {
    learn(text = "", samples) {
      const chars = lettersOf(text);
      if (chars >= 2)
        secondsPerChar = 0.7 * secondsPerChar + (0.3 * samples) / 24000 / chars;
    },
    lasts: (words) => (words ? lettersOf(words) * secondsPerChar : undefined),
  };
}
