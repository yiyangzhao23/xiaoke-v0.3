// What a body holds of movement and height. It is for checks: nothing may come from
// nowhere.
import { type State, gravity, read } from "./state.ts";

export type Holds = {
  energy: number; // joules
  push: number[]; // its movement as a whole, newton seconds
  round: number[]; // and its swing as a whole
};

// The places have to be worked out before.
export function holdsOf(state: State): Holds {
  const { n, mass, across, longer, axis, R, mid, spin, at, speed } = state;
  let energy = 0;
  const push = [0, 0, 0];
  const round = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    const [c, o, p, v] = [
      read(mid, i),
      read(spin, i),
      read(at, i),
      read(speed, i),
    ];
    const m = mass[i];
    const u = [0, 3, 6].map(
      (r) =>
        R[9 * i + r] * axis[3 * i] +
        R[9 * i + r + 1] * axis[3 * i + 1] +
        R[9 * i + r + 2] * axis[3 * i + 2],
    );
    const uo = longer[i] * (u[0] * o[0] + u[1] * o[1] + u[2] * o[2]);
    const w = [0, 1, 2].map(
      (k) =>
        v[k] +
        o[(k + 1) % 3] * c[(k + 2) % 3] -
        o[(k + 2) % 3] * c[(k + 1) % 3],
    );
    const x = [0, 1, 2].map((k) => p[k] + c[k]);
    for (let k = 0; k < 3; k++) {
      const L = across[i] * o[k] + uo * u[k];
      energy += (m * w[k] * w[k] + L * o[k]) / 2;
      push[k] += m * w[k];
      round[k] +=
        L +
        m * (x[(k + 1) % 3] * w[(k + 2) % 3] - x[(k + 2) % 3] * w[(k + 1) % 3]);
    }
    energy += m * gravity * x[1];
  }
  return { energy, push, round };
}
