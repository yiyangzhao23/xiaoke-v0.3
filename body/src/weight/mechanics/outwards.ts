// How every part speeds up from what acts on it. What acts is handed on inwards to
// the first part, and from there each part follows the one it hangs on. How hard
// they are to move is known by then (inwards.ts).
import type { State } from "./state.ts";

export type Outwards = {
  move(): void; // works out rush for all parts
};

export function createOutwards(state: State): Outwards {
  const { n, parent, arm, round, bent, gives, needs } = state;
  const { H, Mr, E, EH, free, rush } = state;
  const Eu = new Float64Array(3 * n);

  function move() {
    for (let i = n - 1; i > 0; i--) feels(i);
    first();
    for (let i = 1; i < n; i++) outwards(i);
  }

  // What the part in front feels of what acts on this one, and on all that hangs on it.
  function feels(i: number) {
    const [a, s, m] = [3 * i, 6 * i, 9 * i];
    const [pa, ps] = [3 * parent[i], 6 * parent[i]];
    const g = gives[i];
    const ux = bent[a] - needs[s],
      uy = bent[a + 1] - needs[s + 1],
      uz = bent[a + 2] - needs[s + 2];
    const vx = (Eu[a] = E[s] * ux + E[s + 1] * uy + E[s + 2] * uz);
    const vy = (Eu[a + 1] = E[s + 1] * ux + E[s + 3] * uy + E[s + 4] * uz);
    const vz = (Eu[a + 2] = E[s + 2] * ux + E[s + 4] * uy + E[s + 5] * uz);
    // Its joint goes round the one in front.
    const dx = arm[a],
      dy = arm[a + 1],
      dz = arm[a + 2];
    const ox = round[pa],
      oy = round[pa + 1],
      oz = round[pa + 2];
    const od = ox * dx + oy * dy + oz * dz;
    const oo = ox * ox + oy * oy + oz * oz;
    const rx = ox * od - dx * oo,
      ry = oy * od - dy * oo,
      rz = oz * od - dz * oo;
    const fx =
      needs[s + 3] +
      (H[m] * vx + H[m + 3] * vy + H[m + 6] * vz) +
      (Mr[s] * rx + Mr[s + 1] * ry + Mr[s + 2] * rz);
    const fy =
      needs[s + 4] +
      (H[m + 1] * vx + H[m + 4] * vy + H[m + 7] * vz) +
      (Mr[s + 1] * rx + Mr[s + 3] * ry + Mr[s + 4] * rz);
    const fz =
      needs[s + 5] +
      (H[m + 2] * vx + H[m + 5] * vy + H[m + 8] * vz) +
      (Mr[s + 2] * rx + Mr[s + 4] * ry + Mr[s + 5] * rz);
    const over = (r: number) =>
      g * (EH[m + r] * rx + EH[m + r + 1] * ry + EH[m + r + 2] * rz);
    needs[ps] += bent[a] - g * vx + over(0) + dy * fz - dz * fy;
    needs[ps + 1] += bent[a + 1] - g * vy + over(3) + dz * fx - dx * fz;
    needs[ps + 2] += bent[a + 2] - g * vz + over(6) + dx * fy - dy * fx;
    needs[ps + 3] += fx;
    needs[ps + 4] += fy;
    needs[ps + 5] += fz;
  }
  // The first part hangs on nothing.
  function first() {
    const force = (c: number) =>
      EH[c] * needs[0] +
      EH[3 + c] * needs[1] +
      EH[6 + c] * needs[2] -
      needs[3 + c];
    const [fx, fy, fz] = [force(0), force(1), force(2)];
    const ax = (rush[3] = free[0] * fx + free[1] * fy + free[2] * fz);
    const ay = (rush[4] = free[1] * fx + free[3] * fy + free[4] * fz);
    const az = (rush[5] = free[2] * fx + free[4] * fy + free[5] * fz);
    const [nx, ny, nz] = needs;
    for (let r = 0; r < 3; r++) {
      const [x, y, z] = [
        [E[0], E[1], E[2]],
        [E[1], E[3], E[4]],
        [E[2], E[4], E[5]],
      ][r];
      const b = 3 * r;
      rush[r] =
        -(x * nx + y * ny + z * nz) -
        (EH[b] * ax + EH[b + 1] * ay + EH[b + 2] * az);
    }
  }
  // The others follow.
  function outwards(i: number) {
    const [a, s, m] = [3 * i, 6 * i, 9 * i];
    const [pa, ps] = [3 * parent[i], 6 * parent[i]];
    const g = gives[i];
    const dx = arm[a],
      dy = arm[a + 1],
      dz = arm[a + 2];
    const ox = round[pa],
      oy = round[pa + 1],
      oz = round[pa + 2];
    const od = ox * dx + oy * dy + oz * dz;
    const oo = ox * ox + oy * oy + oz * oz;
    const px = rush[ps],
      py = rush[ps + 1],
      pz = rush[ps + 2];
    const ax = rush[ps + 3] + py * dz - pz * dy + ox * od - dx * oo;
    const ay = rush[ps + 4] + pz * dx - px * dz + oy * od - dy * oo;
    const az = rush[ps + 5] + px * dy - py * dx + oz * od - dz * oo;
    rush[s] =
      Eu[a] +
      g * (E[s] * px + E[s + 1] * py + E[s + 2] * pz) -
      (EH[m] * ax + EH[m + 1] * ay + EH[m + 2] * az);
    rush[s + 1] =
      Eu[a + 1] +
      g * (E[s + 1] * px + E[s + 3] * py + E[s + 4] * pz) -
      (EH[m + 3] * ax + EH[m + 4] * ay + EH[m + 5] * az);
    rush[s + 2] =
      Eu[a + 2] +
      g * (E[s + 2] * px + E[s + 4] * py + E[s + 5] * pz) -
      (EH[m + 6] * ax + EH[m + 7] * ay + EH[m + 8] * az);
    rush[s + 3] = ax;
    rush[s + 4] = ay;
    rush[s + 5] = az;
  }
  return { move };
}
