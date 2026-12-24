// The floor of an open place, such as the stage: a round of light with thin
// rings. A floor with walls round it is in boards.ts.
import * as THREE from "three";
import type { Open } from "./file.ts";
import { picture } from "./light.ts";
import { ease } from "./measure.ts";

/** How far it goes, where its rings are, and how many dots there are to a metre. */
export const open = { far: 4.2, rings: [0.9, 1.8, 2.7], fine: 90 };

/** That floor: brightest in the middle, and lost in what is around before it ends. */
export function roundOf({ color, line }: Open["round"]): THREE.DataTexture {
  const [floor, ring] = [color, line].map((c) =>
    new THREE.Color(c).convertLinearToSRGB().multiplyScalar(255).toArray(),
  );
  // So far from the middle, it is the same all round.
  const at = (r: number) => {
    const near = open.rings.map((far) => Math.exp(-(((r - far) / 0.011) ** 2)));
    const on = 0.34 * Math.max(...near);
    const light = 0.72 + 0.5 * Math.exp(-((r / 1.1) ** 2));
    return [
      ...floor.map((c, k) => c * light + (ring[k] - c) * on),
      255 * (1 - ease(0.6, open.far, r)),
    ];
  };
  const steps = 8; // to a dot
  const n = Math.round(2 * open.far * open.fine);
  const all = Array.from({ length: n * steps }, (_, i) =>
    at(i / steps / open.fine),
  );
  const dots = new Uint8ClampedArray(n * n * 4);
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const r = Math.hypot(i + 0.5 - n / 2, j + 0.5 - n / 2);
      const here = all[Math.floor(r * steps)];
      // Uneven by less than one step, so that no edges are seen in the fading.
      const uneven =
        ((Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1) / 2;
      for (let c = 0; c < 4; c++) dots[(j * n + i) * 4 + c] = here[c] + uneven;
    }
  return picture(new Uint8Array(dots.buffer), n, n);
}
