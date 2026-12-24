// The picture of her: how large she is in the window, and which height is in the
// middle of it. One rule for all she does: what counts of her, that is her head and
// a hand that is doing something, is seen between what lies at the top of the window
// and her words. She stands behind the words with her feet at the foot of the
// window, and above them when she is low enough for that.
//
// The picture is calm. It moves when something that counts is covered or cut
// off, and else only when she has been different for a while.
// This file says when it moves and how fast; what fits is worked out in fit.ts.
import { clamp } from "../maths/index.ts";
import { Follow } from "../timing/index.ts";
import { differ, fit, lost, sizeAt, sizes, type Counts } from "./fit.ts";
import type { Framed, Framing, Window } from "./types.ts";

// Seconds until it follows what does not need it, and when she has gone down.
const patience = 2.5;
const soon = 0.8;

// The framing of one window: it remembers the last picture and goes on from it.
export function createFraming(): Framing {
  let window: Window | undefined;
  let aimed: Counts | undefined;
  // What her hands took up lately: they may come back to it, as in a dance.
  const lately = { above: 0, below: 0, side: 0 };
  const seen = { above: -9, below: -9, side: -9 };
  let shown: Framed | undefined;
  // On its way to what is aimed at, as a heavy camera would go.
  let is: number[] = [];
  let pace = [0, 0, 0, 0];
  let quick = 0;
  let last = 0;
  const cover = new Follow([0]);
  let covers = -1;
  let since = 0; // when she began to be different

  return {
    see: (to) => void (window = to),
    side: (near) => {
      if (!window) return Infinity;
      const { whole, close } = sizes(window, aimed?.words ?? window.words);
      return window.wide / 2 / sizeAt(near, whole, close);
    },
    clear: () => {
      if (!window) return 0;
      const { whole, close } = sizes(window, aimed?.words ?? window.words);
      return clamp((1 / whole - 1 / 330) / (1 / whole - 1 / close), 0, 1);
    },
    near: () => {
      if (!window || !shown) return 0;
      const { whole, close } = sizes(window, 0);
      return (1 / whole - 1 / shown.scale) / (1 / whole - 1 / close);
    },
    lowest: (t) =>
      window && shown
        ? shown.middle -
          (window.high / 2 - window.foot - cover.at(t)[0]) / shown.scale
        : -Infinity,
    frame(t, near, extent, held) {
      const w = window;
      if (!w) return undefined;
      if (w.words !== covers) {
        cover.aim([w.words], t, covers < 0 ? 0.02 : 0.5);
        covers = w.words;
      }
      for (const k of ["above", "below", "side"] as const)
        if (extent[k] >= lately[k] || t - seen[k] > 2)
          [lately[k], seen[k]] = [extent[k], t];
      const [hat, chin] = extent.head;
      const top = hat + lately.above;
      const low = chin - lately.below;
      const her = { top, low, side: lately.side, words: w.words };
      aimed ??= her;
      const now = fit(w, near, aimed);
      const far = differ(fit(w, near, her), now);
      // Words that go away move nothing.
      const own = differ(fit(w, near, { ...her, words: aimed.words }), now);
      if (own <= 1) since = t;
      const covered = far > 1 && lost(w, now, her);
      if (
        covered ||
        t - since > (her.top < 0.8 * aimed.top ? soon : patience)
      ) {
        [aimed, since] = [her, t];
        quick = covered ? 6 : 3.2;
      }
      const to = [aimed.top, aimed.low, aimed.side, aimed.words];
      if (!is.length) is = to;
      // A spring that does not swing over, exact for any time between frames.
      const dt = clamp(t - last, 0, 0.5);
      const fade = Math.exp(-quick * dt);
      last = t;
      const off = is.map((v, i) => v - to[i]);
      const drive = pace.map((v, i) => v + quick * off[i]);
      is = to.map((v, i) => v + (off[i] + drive[i] * dt) * fade);
      pace = pace.map((v, i) => (v - quick * drive[i] * dt) * fade);
      const [top1, low1, side, words] = is;
      return (shown = fit(
        w,
        near,
        { top: top1, low: low1, side, words },
        held,
      ));
    },
  };
}
