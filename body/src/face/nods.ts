// The small beats of her head: with louder syllables while she speaks, and with the
// steps of a dance.
import type { Life } from "../timing/index.ts";

export type Nods = {
  // How far she nods at the moment, in degrees.
  is: () => number;
  // One nod, on a beat.
  nod: (much: number) => void;
  // One frame of listening to how loud she speaks.
  frame: (dt: number) => void;
};

// Her nods: a spring that is pushed.
export function createNods(life: Life): Nods {
  const nodding = { x: 0, v: 0, loud: 0 };
  return {
    is: () => nodding.x,
    nod: (much) => void (nodding.v -= 110 * much),
    frame(dt) {
      const rise = life.level - nodding.loud;
      nodding.loud += rise * Math.min(1, dt * 9);
      if (rise > 0.035)
        nodding.v -= rise * 260 * dt * 6 * (0.5 + life.feelOf().life / 2);
      // In small steps: with fewer than 12 pictures a second one step would
      // overshoot more each time and throw her head back.
      const steps = Math.ceil(dt * 60) || 1;
      for (let i = 0; i < steps; i++) {
        nodding.v += ((-150 * nodding.x - 17 * nodding.v) * dt) / steps;
        nodding.x += (nodding.v * dt) / steps;
      }
    },
  };
}
