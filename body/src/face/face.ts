// Her face and eyes, put together: where she looks (eyes.ts), how she blinks
// (lids.ts), what her face shows (shows.ts), and the small beats of her head while
// she speaks (nods.ts).
import type { Life } from "../timing/index.ts";
import type { Shape } from "../figure/index.ts";
import type { Ground } from "../legs/index.ts";
import type { View } from "../view/index.ts";
import { createEyes } from "./eyes.ts";
import { createLids } from "./lids.ts";
import { createNods } from "./nods.ts";
import { createShown } from "./shows.ts";
import type { HerFace } from "./types.ts";

// The face of one body.
export function createFace(
  her: Shape,
  life: Life,
  ground: Ground,
  view: View,
): HerFace {
  const lids = createLids(life);
  const eyes = createEyes(her, life, ground, view, lids);
  const shown = createShown(life, lids);
  const nods = createNods(life);
  return {
    look: eyes.look,
    gaze: eyes.gaze,
    along: eyes.along,
    lids: lids.frame,
    face: shown.frame,
    speechBeats: nods.frame,
    nods: nods.is,
    nod: nods.nod,
    refresh() {
      eyes.refresh();
      shown.refresh();
    },
    asked: (t) => ({ lids: lids.asked(t), gaze: !!eyes.asked() }),
    signs: () => shown.signs() || eyes.signs(),
  };
}
