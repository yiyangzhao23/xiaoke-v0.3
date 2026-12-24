// When she is drawn: at each picture of the screen, less often behind a game, and
// not at all while nobody can see her.

// Behind a game she moves at this rate: her springs take steps of up to
// 50 ms, so slower than this she would seem to move under water.
const behind = 20;

/** What takes time in a frame, in milliseconds, evened out. */
export type Spent = {
  apart: number; // from one frame to the next
  whole: number; // all of a frame
  means: number; // of that, what she means to do
  weighs: number; // and what her weight makes of it
};

export type Loop = {
  /** Goes on, if there is a reason to. */
  wake(): void;
  /** Something covers her, or no longer. */
  cover(on: boolean): void;
  /** A game is running, so she takes less of the computer. */
  playing(on: boolean): void;
  /** For tests: nothing is drawn by itself. */
  pause(on: boolean): void;
  readonly spent: Readonly<Spent>;
  /** How many frames there have been. */
  drawn(): number;
};

/**
 * Calls draw as often as she should be drawn, with the time in milliseconds; draw
 * says what of its own time it knows. ready says whether she is there.
 */
export function createLoop(
  ready: () => boolean,
  draw: (now: number) => Partial<Spent> | undefined,
): Loop {
  let frame = 0;
  let last = 0;
  let drawn = 0;
  let paused = false;
  let hidden = false;
  let playing = false;
  const spent: Spent = { apart: 0, whole: 0, means: 0, weighs: 0 };
  const parts = ["apart", "whole", "means", "weighs"] as const;
  function spend(now: Partial<Spent>) {
    for (const k of parts) {
      const v = now[k];
      if (v !== undefined) spent[k] += (v - spent[k]) / 20;
    }
  }
  function step(now: number) {
    frame = 0;
    wake();
    const slow = playing && !document.hasFocus();
    if (slow && now - last < 1000 / behind - 4) return;
    const begun = performance.now();
    spend({ apart: now - last });
    last = now;
    drawn++;
    const own = draw(now);
    spend({ whole: performance.now() - begun, ...own });
  }
  function wake() {
    if (!frame && ready() && !paused && !hidden)
      frame = requestAnimationFrame(step);
  }
  return {
    wake,
    cover(on) {
      hidden = on;
      wake();
    },
    playing: (on) => void (playing = on),
    pause(on) {
      paused = on;
      wake();
    },
    spent,
    drawn: () => drawn,
  };
}
