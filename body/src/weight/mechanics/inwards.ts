// From the ends inwards: how hard each part is to move together with all that hangs
// on it. outwards.ts lets it move then.
import type { State } from "./state.ts";

export type Inwards = {
  gather(): void; // all parts, from the ends to the first
};

export function createInwards(state: State): Inwards {
  const { n, parent, arm, gives, I, H, M, Hs, Ms } = state;
  const { Mr, E, EH, free } = state;

  function gather() {
    for (let k = 0; k < H.length; k++) H[k] += Hs[k];
    for (let k = 0; k < M.length; k++) M[k] += Ms[k];
    for (let i = n - 1; i > 0; i--) inwards(i);
    ready();
  }

  // What the part in front feels of this one, and all that hangs on it.
  function inwards(i: number) {
    const [a, s, m] = [3 * i, 6 * i, 9 * i];
    const p = parent[i];
    const [ps, pm] = [6 * p, 9 * p];
    const g = gives[i];
    invert(
      E,
      s,
      I[s] + g,
      I[s + 1],
      I[s + 2],
      I[s + 3] + g,
      I[s + 4],
      I[s + 5] + g,
    );
    const e0 = E[s],
      e1 = E[s + 1],
      e2 = E[s + 2],
      e3 = E[s + 3],
      e4 = E[s + 4],
      e5 = E[s + 5];
    for (let c = 0; c < 3; c++) {
      const x = H[m + c],
        y = H[m + 3 + c],
        z = H[m + 6 + c];
      EH[m + c] = e0 * x + e1 * y + e2 * z;
      EH[m + 3 + c] = e1 * x + e3 * y + e4 * z;
      EH[m + 6 + c] = e2 * x + e4 * y + e5 * z;
    }
    const lost = (r: number, c: number) =>
      H[m + r] * EH[m + c] +
      H[m + 3 + r] * EH[m + 3 + c] +
      H[m + 6 + r] * EH[m + 6 + c];
    const m0 = M[s] - lost(0, 0),
      m1 = M[s + 1] - lost(0, 1),
      m2 = M[s + 2] - lost(0, 2),
      m3 = M[s + 3] - lost(1, 1),
      m4 = M[s + 4] - lost(1, 2),
      m5 = M[s + 5] - lost(2, 2);
    Mr[s] = m0;
    Mr[s + 1] = m1;
    Mr[s + 2] = m2;
    Mr[s + 3] = m3;
    Mr[s + 4] = m4;
    Mr[s + 5] = m5;
    const dx = arm[a],
      dy = arm[a + 1],
      dz = arm[a + 2];
    M[ps] += m0;
    M[ps + 1] += m1;
    M[ps + 2] += m2;
    M[ps + 3] += m3;
    M[ps + 4] += m4;
    M[ps + 5] += m5;
    // The arm times what it takes to move the joint, column by column.
    const k0 = dy * m2 - dz * m1,
      k1 = dy * m4 - dz * m3,
      k2 = dy * m5 - dz * m4,
      k3 = dz * m0 - dx * m2,
      k4 = dz * m1 - dx * m4,
      k5 = dz * m2 - dx * m5,
      k6 = dx * m1 - dy * m0,
      k7 = dx * m3 - dy * m1,
      k8 = dx * m4 - dy * m2;
    const h0 = g * EH[m],
      h1 = g * EH[m + 1],
      h2 = g * EH[m + 2],
      h3 = g * EH[m + 3],
      h4 = g * EH[m + 4],
      h5 = g * EH[m + 5],
      h6 = g * EH[m + 6],
      h7 = g * EH[m + 7],
      h8 = g * EH[m + 8];
    H[pm] += h0 + k0;
    H[pm + 1] += h1 + k1;
    H[pm + 2] += h2 + k2;
    H[pm + 3] += h3 + k3;
    H[pm + 4] += h4 + k4;
    H[pm + 5] += h5 + k5;
    H[pm + 6] += h6 + k6;
    H[pm + 7] += h7 + k7;
    H[pm + 8] += h8 + k8;
    const p0 = h0 + k0 / 2,
      p1 = h1 + k1 / 2,
      p2 = h2 + k2 / 2,
      p3 = h3 + k3 / 2,
      p4 = h4 + k4 / 2,
      p5 = h5 + k5 / 2,
      p6 = h6 + k6 / 2,
      p7 = h7 + k7 / 2,
      p8 = h8 + k8 / 2;
    const gg = g * g;
    I[ps] += g - gg * e0 + 2 * (dy * p2 - dz * p1);
    I[ps + 1] += -gg * e1 + (dz * p0 - dx * p2) + (dy * p5 - dz * p4);
    I[ps + 2] += -gg * e2 + (dx * p1 - dy * p0) + (dy * p8 - dz * p7);
    I[ps + 3] += g - gg * e3 + 2 * (dz * p3 - dx * p5);
    I[ps + 4] += -gg * e4 + (dx * p4 - dy * p3) + (dz * p6 - dx * p8);
    I[ps + 5] += g - gg * e5 + 2 * (dx * p7 - dy * p6);
  }
  // The same for the first part, which hangs on nothing.
  function ready() {
    invert(E, 0, I[0], I[1], I[2], I[3], I[4], I[5]);
    const [e0, e1, e2, e3, e4, e5] = E;
    for (let c = 0; c < 3; c++) {
      EH[c] = e0 * H[c] + e1 * H[3 + c] + e2 * H[6 + c];
      EH[3 + c] = e1 * H[c] + e3 * H[3 + c] + e4 * H[6 + c];
      EH[6 + c] = e2 * H[c] + e4 * H[3 + c] + e5 * H[6 + c];
    }
    const lost = (r: number, c: number) =>
      H[r] * EH[c] + H[3 + r] * EH[3 + c] + H[6 + r] * EH[6 + c];
    invert(
      free,
      0,
      M[0] - lost(0, 0),
      M[1] - lost(0, 1),
      M[2] - lost(0, 2),
      M[3] - lost(1, 1),
      M[4] - lost(1, 2),
      M[5] - lost(2, 2),
    );
  }
  return { gather };
}

// The inverse of a symmetric matrix.
function invert(
  to: Float64Array,
  s: number,
  a: number,
  b: number,
  c: number,
  d: number,
  e: number,
  f: number,
) {
  const x = d * f - e * e,
    y = c * e - b * f,
    z = b * e - c * d;
  const k = 1 / (a * x + b * y + c * z);
  to[s] = x * k;
  to[s + 1] = y * k;
  to[s + 2] = z * k;
  to[s + 3] = (a * f - c * c) * k;
  to[s + 4] = (b * c - a * e) * k;
  to[s + 5] = (a * d - b * b) * k;
}
