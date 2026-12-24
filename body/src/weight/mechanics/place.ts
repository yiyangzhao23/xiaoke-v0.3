// Where the parts are and how they go on, with no force in it: from their turns to
// their places, and a moment on as they spin.
import type { State } from "./state.ts";

export type Places = {
  place(): void; // where everything is and how fast, from the turns
  drift(h: number): void; // so many seconds on, as it is
};

export function createPlaces(state: State): Places {
  const { n, parent, from, middle } = state;
  const { turn, spin, at, speed, R, arm, mid } = state;

  function place() {
    for (let i = 0; i < n; i++) {
      const [a, b, m] = [3 * i, 4 * i, 9 * i];
      const x = turn[b],
        y = turn[b + 1],
        z = turn[b + 2],
        w = turn[b + 3];
      R[m] = 1 - 2 * (y * y + z * z);
      R[m + 1] = 2 * (x * y - z * w);
      R[m + 2] = 2 * (x * z + y * w);
      R[m + 3] = 2 * (x * y + z * w);
      R[m + 4] = 1 - 2 * (x * x + z * z);
      R[m + 5] = 2 * (y * z - x * w);
      R[m + 6] = 2 * (x * z - y * w);
      R[m + 7] = 2 * (y * z + x * w);
      R[m + 8] = 1 - 2 * (x * x + y * y);
      rotate(R, mid, a, m, middle, a);
      if (!i) continue;
      const p = 3 * parent[i];
      rotate(R, arm, a, 3 * p, from, a);
      const dx = arm[a],
        dy = arm[a + 1],
        dz = arm[a + 2];
      const ox = spin[p],
        oy = spin[p + 1],
        oz = spin[p + 2];
      at[a] = at[p] + dx;
      at[a + 1] = at[p + 1] + dy;
      at[a + 2] = at[p + 2] + dz;
      speed[a] = speed[p] + oy * dz - oz * dy;
      speed[a + 1] = speed[p + 1] + oz * dx - ox * dz;
      speed[a + 2] = speed[p + 2] + ox * dy - oy * dx;
    }
  }

  function drift(h: number) {
    for (let k = 0; k < 3; k++) at[k] += h * speed[k];
    for (let i = 0; i < n; i++) {
      const [a, b] = [3 * i, 4 * i];
      const x = spin[a] * h * 0.5,
        y = spin[a + 1] * h * 0.5,
        z = spin[a + 2] * h * 0.5;
      const qx = turn[b],
        qy = turn[b + 1],
        qz = turn[b + 2],
        qw = turn[b + 3];
      const tx = qx + x * qw + y * qz - z * qy,
        ty = qy + y * qw + z * qx - x * qz,
        tz = qz + z * qw + x * qy - y * qx,
        tw = qw - x * qx - y * qy - z * qz;
      const k = 1 / Math.sqrt(tx * tx + ty * ty + tz * tz + tw * tw);
      turn[b] = tx * k;
      turn[b + 1] = ty * k;
      turn[b + 2] = tz * k;
      turn[b + 3] = tw * k;
    }
  }
  return { place, drift };
}

// A direction of a part, as seen from outside: it stands in v from k on, the matrix
// of the part in R from m on, and what comes of it goes to t and on.
export function rotate(
  R: Float64Array,
  to: Float64Array,
  t: number,
  m: number,
  v: Float64Array,
  k: number,
): void {
  const x = v[k],
    y = v[k + 1],
    z = v[k + 2];
  to[t] = R[m] * x + R[m + 1] * y + R[m + 2] * z;
  to[t + 1] = R[m + 3] * x + R[m + 4] * y + R[m + 5] * z;
  to[t + 2] = R[m + 6] * x + R[m + 7] * y + R[m + 8] * z;
}
