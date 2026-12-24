// What the parts are by themselves: how hard each is to move, and what its own
// weight and its going round take. What acts on them from outside is in acts.ts.
import { rotate } from "./place.ts";
import { type State, gravity } from "./state.ts";

export type Inertia = {
  alone(): void; // every part with its own weight, and nothing on it yet
  rounds(): void; // what going round takes, and gravity gives
};

export function createInertia(state: State): Inertia {
  const { n, parent, mass, across, longer, axis } = state;
  const { R, arm, mid, long, round } = state;
  const { I, H, M, needs, acts, Hs, Ms } = state;
  // How its joint speeds up only because the parts before it go round. That turns
  // its speed and does not bring it nearer to anything, so what holds it from
  // outside does not feel it.
  const swirl = new Float64Array(3 * n);

  function alone() {
    for (let i = 0; i < n; i++) {
      const [a, s, m9] = [3 * i, 6 * i, 9 * i];
      const m = mass[i];
      const cx = mid[a],
        cy = mid[a + 1],
        cz = mid[a + 2];
      rotate(R, long, a, m9, axis, a);
      const ux = long[a],
        uy = long[a + 1],
        uz = long[a + 2];
      const l = longer[i];
      const t = across[i];
      I[s] = t + l * ux * ux + m * (cy * cy + cz * cz);
      I[s + 1] = l * ux * uy - m * cx * cy;
      I[s + 2] = l * ux * uz - m * cx * cz;
      I[s + 3] = t + l * uy * uy + m * (cx * cx + cz * cz);
      I[s + 4] = l * uy * uz - m * cy * cz;
      I[s + 5] = t + l * uz * uz + m * (cx * cx + cy * cy);
      H[m9] = H[m9 + 4] = H[m9 + 8] = 0;
      H[m9 + 1] = -m * cz;
      H[m9 + 2] = m * cy;
      H[m9 + 3] = m * cz;
      H[m9 + 5] = -m * cx;
      H[m9 + 6] = -m * cy;
      H[m9 + 7] = m * cx;
      M[s] = M[s + 3] = M[s + 5] = m;
      M[s + 1] = M[s + 2] = M[s + 4] = 0;
    }
  }

  function rounds() {
    swirl[0] = swirl[1] = swirl[2] = 0;
    for (let i = 0; i < n; i++) {
      const [a, s, m9] = [3 * i, 6 * i, 9 * i];
      const m = mass[i];
      const cx = mid[a],
        cy = mid[a + 1],
        cz = mid[a + 2];
      const ox = round[a],
        oy = round[a + 1],
        oz = round[a + 2];
      const ux = long[a],
        uy = long[a + 1],
        uz = long[a + 2];
      if (i) {
        const p = 3 * parent[i];
        const [px, py, pz] = [round[p], round[p + 1], round[p + 2]];
        const dx = arm[a],
          dy = arm[a + 1],
          dz = arm[a + 2];
        const od = px * dx + py * dy + pz * dz;
        const oo = px * px + py * py + pz * pz;
        swirl[a] = swirl[p] + px * od - dx * oo;
        swirl[a + 1] = swirl[p + 1] + py * od - dy * oo;
        swirl[a + 2] = swirl[p + 2] + pz * od - dz * oo;
      }
      const wx = swirl[a],
        wy = swirl[a + 1],
        wz = swirl[a + 2];
      const oc = ox * cx + oy * cy + oz * cz;
      const oo = ox * ox + oy * oy + oz * oz;
      const fx = m * (ox * oc - cx * oo);
      const fy = m * (oy * oc - cy * oo + gravity);
      const fz = m * (oz * oc - cz * oo);
      const g = longer[i] * (ux * ox + uy * oy + uz * oz);
      const held = (r: number) =>
        Hs[m9 + r] * wx + Hs[m9 + r + 1] * wy + Hs[m9 + r + 2] * wz;
      needs[s] =
        g * (oy * uz - oz * uy) + cy * fz - cz * fy - acts[s] - held(0);
      needs[s + 1] =
        g * (oz * ux - ox * uz) + cz * fx - cx * fz - acts[s + 1] - held(3);
      needs[s + 2] =
        g * (ox * uy - oy * ux) + cx * fy - cy * fx - acts[s + 2] - held(6);
      needs[s + 3] =
        fx - acts[s + 3] - (Ms[s] * wx + Ms[s + 1] * wy + Ms[s + 2] * wz);
      needs[s + 4] =
        fy - acts[s + 4] - (Ms[s + 1] * wx + Ms[s + 3] * wy + Ms[s + 4] * wz);
      needs[s + 5] =
        fz - acts[s + 5] - (Ms[s + 2] * wx + Ms[s + 4] * wy + Ms[s + 5] * wz);
    }
  }
  return { alone, rounds };
}
