// The floor under her. It pushes, never pulls, and holds what stands on it from
// sliding as far as friction goes: each spot is tied to where it came down.
import type { Flat } from "../../figure/index.ts";
import { clamp } from "../../maths/index.ts";
import { type Body, type Meant, heavy } from "../body/index.ts";

export const grip = 0.9; // friction on the floor

/** What can carry her: a place, the part that is there, and how much of it. */
export type Bearing = {
  readonly part: number;
  readonly much: number; // 0 to 1
  readonly at: Flat;
};
type Tie = { on: boolean; x: number; z: number };

export type Floor = {
  // Where a spot is down, and so held from sliding: how far it was drawn from there.
  readonly down: Tie[];
  readonly bears: Float64Array; // how much rests on each spot, newtons
  // What can carry her now: of every part that rests on the floor, and that she
  // does not mean to lift, all that touches it or nearly does.
  resting(): Bearing[];
  starts(): void; // what she means to have down is down, and nothing slides
  act(h: number): void; // in every small step
};

export function createFloor(
  { spots, spotAt, tree, weight }: Body,
  { meant, lies }: Meant,
): Floor {
  const down: Tie[] = spots.map(() => ({ on: false, x: 0, z: 0 }));
  const bears = new Float64Array(spots.length);
  const floorStiff = (weight * heavy) / 0.0015 / 4;
  const floorDamp = 2 * Math.sqrt(floorStiff * weight * 0.25);

  function resting(): Bearing[] {
    const felt = new Set<number>();
    spots.forEach(({ part }, j) => {
      if (down[j].on && lies[part] > 0.1) felt.add(part);
    });
    return spots.flatMap(({ part, r }, j) => {
      if (!felt.has(part)) return [];
      const [x, y, z] = spotAt(j);
      const much = clamp(1.5 - (y - r) / 0.01, 0, 1);
      return much ? [{ part, much, at: [x, z] }] : [];
    });
  }

  function act(h: number) {
    const { R, at, speed, spin } = tree;
    for (let j = 0; j < spots.length; j++) {
      const { part, at: from, r } = spots[j];
      const tie = down[j];
      bears[j] = 0;
      const [a, m] = [3 * part, 9 * part];
      const [fx, fy, fz] = from;
      const sy = R[m + 3] * fx + R[m + 4] * fy + R[m + 5] * fz - r;
      // Where she means to be lower than the floor, something is there.
      const y = at[a + 1] + sy - Math.min(0, meant[j].low);
      if (y > 0.05) {
        tie.on = false;
        continue;
      }
      const sx = R[m] * fx + R[m + 1] * fy + R[m + 2] * fz;
      const sz = R[m + 6] * fx + R[m + 7] * fy + R[m + 8] * fz;
      const vx = speed[a] + spin[a + 1] * sz - spin[a + 2] * sy,
        vy = speed[a + 1] + spin[a + 2] * sx - spin[a] * sz,
        vz = speed[a + 2] + spin[a] * sy - spin[a + 1] * sx;
      const next = y + h * vy;
      const f = -floorStiff * next - floorDamp * vy;
      if (next >= 0 || f <= 0) {
        tie.on = false;
        continue;
      }
      if (!tie.on) Object.assign(tie, { on: true, x: 0, z: 0 });
      else {
        tie.x += h * vx;
        tie.z += h * vz;
      }
      bears[j] = f;
      let [gx, gz] = [
        -floorStiff * (tie.x + h * vx) - floorDamp * vx,
        -floorStiff * (tie.z + h * vz) - floorDamp * vz,
      ];
      const rough = grip * Math.max(0.1, lies[part]);
      const sticks = Math.min(
        1,
        (rough * f) / Math.max(1e-9, Math.hypot(gx, gz)),
      );
      gx *= sticks;
      gz *= sticks;
      if (sticks < 1) {
        // It slides, and the tie gives way as much. What only brakes it is not kept
        // in the tie, or it would be given back.
        tie.x *= sticks;
        tie.z *= sticks;
      }
      const give = h * (h * floorStiff + floorDamp);
      tree.pull(
        part,
        sx,
        sy,
        sz,
        gx,
        f,
        gz,
        sticks * give,
        (1 - sticks) * give,
        0,
        1,
        0,
      );
    }
  }

  function starts() {
    down.forEach((tie, j) => {
      const { low } = meant[j];
      Object.assign(tie, { on: low < 0.001, x: 0, z: 0 });
    });
  }
  return { down, bears, resting, starts, act };
}
