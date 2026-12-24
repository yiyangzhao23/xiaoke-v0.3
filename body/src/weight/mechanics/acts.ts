// What acts on the parts in a step. Whatever it is, it is said in one way: so much
// force if the part went on as it is, and by how much less (give) for each bit it
// speeds up. A spring said like this stays quiet at any stiffness, however light
// the part it holds.
import type { State } from "./state.ts";

export type Acts = {
  clear(): void; // nothing acts yet
  // A pull at the joint of part i, which turns it against the one it hangs on.
  bend(i: number, x: number, y: number, z: number, give: number): void;
  // One from outside that turns a part.
  wring(i: number, x: number, y: number, z: number, give: number): void;
  // One from outside at a point, which is so far (s) from the part's joint. Along
  // the direction n it may give way more than across it.
  pull(
    i: number,
    sx: number,
    sy: number,
    sz: number,
    fx: number,
    fy: number,
    fz: number,
    give: number,
    more?: number,
    nx?: number,
    ny?: number,
    nz?: number,
  ): void;
};

export function createActs(state: State): Acts {
  const { I, acts, Hs, Ms, bent, gives } = state;

  function clear() {
    acts.fill(0);
    Hs.fill(0);
    Ms.fill(0);
    bent.fill(0);
    gives.fill(0);
  }
  function bend(i: number, x: number, y: number, z: number, give: number) {
    bent[3 * i] += x;
    bent[3 * i + 1] += y;
    bent[3 * i + 2] += z;
    gives[i] += give;
  }
  function wring(i: number, x: number, y: number, z: number, give: number) {
    const s = 6 * i;
    I[s] += give;
    I[s + 3] += give;
    I[s + 5] += give;
    acts[s] += x;
    acts[s + 1] += y;
    acts[s + 2] += z;
  }
  function pull(
    i: number,
    sx: number,
    sy: number,
    sz: number,
    fx: number,
    fy: number,
    fz: number,
    give: number,
    more = 0,
    nx = 0,
    ny = 0,
    nz = 0,
  ) {
    const [s, m] = [6 * i, 9 * i];
    Ms[s] += give + more * nx * nx;
    Ms[s + 1] += more * nx * ny;
    Ms[s + 2] += more * nx * nz;
    Ms[s + 3] += give + more * ny * ny;
    Ms[s + 4] += more * ny * nz;
    Ms[s + 5] += give + more * nz * nz;
    const kx = sy * nz - sz * ny,
      ky = sz * nx - sx * nz,
      kz = sx * ny - sy * nx;
    Hs[m] += more * kx * nx;
    Hs[m + 1] += more * kx * ny - give * sz;
    Hs[m + 2] += more * kx * nz + give * sy;
    Hs[m + 3] += more * ky * nx + give * sz;
    Hs[m + 4] += more * ky * ny;
    Hs[m + 5] += more * ky * nz - give * sx;
    Hs[m + 6] += more * kz * nx - give * sy;
    Hs[m + 7] += more * kz * ny + give * sx;
    Hs[m + 8] += more * kz * nz;
    I[s] += give * (sy * sy + sz * sz) + more * kx * kx;
    I[s + 1] += more * kx * ky - give * sx * sy;
    I[s + 2] += more * kx * kz - give * sx * sz;
    I[s + 3] += give * (sx * sx + sz * sz) + more * ky * ky;
    I[s + 4] += more * ky * kz - give * sy * sz;
    I[s + 5] += give * (sx * sx + sy * sy) + more * kz * kz;
    acts[s] += sy * fz - sz * fy;
    acts[s + 1] += sz * fx - sx * fz;
    acts[s + 2] += sx * fy - sy * fx;
    acts[s + 3] += fx;
    acts[s + 4] += fy;
    acts[s + 5] += fz;
  }
  return { clear, bend, wring, pull };
}
