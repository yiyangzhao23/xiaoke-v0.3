// The floor of a room with walls: its boards, darker under and beside what stands
// on them, and brighter where the light of a window falls. All of it is one
// picture that is made once. The floor of an open place is in round.ts.
import * as THREE from "three";
import type { Furniture, Vec, Walled } from "./file.ts";
import { picture } from "./light.ts";
import { degree, ease, from } from "./measure.ts";

const fine = 56; // dots to a metre

/** How bright one board is: no two are the same, and between them is a gap. */
function board(x: number, wide: number): number {
  const row = Math.floor(x / wide);
  const kind = Math.abs(Math.sin(row * 91.7 + 4)) % 1;
  const gap = Math.abs(x / wide - row - 0.5) > 0.485;
  return (0.94 + 0.09 * kind) * (gap ? 0.86 : 1);
}

/** How much light a thing that stands there leaves at a point. */
function shaded(t: Furniture, x: number, z: number): number {
  const [a, b] = from(t, x, z);
  const past = Math.hypot(
    Math.max(0, Math.abs(a) - t.size[0] / 2),
    Math.max(0, Math.abs(b) - t.size[2] / 2),
  );
  return 1 - 0.34 * (1 - ease(-0.04, 0.2, past));
}

/** How much brighter a point is for the light that falls in at a window. */
function sunny(t: Furniture, sun: Vec, x: number, z: number): number {
  // Back along the light, to where it came through the wall.
  const [sx, sy, sz] = sun;
  const [px, pz] = from(t, x, z);
  const f = t.face * degree;
  const [ux, uz] = [
    sx * Math.cos(f) - sz * Math.sin(f),
    sx * Math.sin(f) + sz * Math.cos(f),
  ];
  if (uz <= 0) return 1;
  const back = pz / uz;
  const across = t.size[0] / 2 - Math.abs(px - ux * back);
  const up = -sy * back - t.at[1];
  const inside = Math.min(across, up, t.size[1] - up);
  return 1 + 0.42 * ease(-0.05, 0.12, inside);
}

/** The whole floor, seen from above. */
export function boardsOf(file: Walled): THREE.DataTexture {
  const { boards, sun } = file;
  const { wide, deep } = file.floor;
  const [w, h] = [Math.round(wide * fine), Math.round(deep * fine)];
  const dots = new Uint8Array(w * h * 4);
  const color = new THREE.Color(boards.color);
  const c = new THREE.Color();
  const standing = file.things.filter((t) => t.solid);
  const panes = file.things.filter((t) => t.window);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = ((i + 0.5) / w - 0.5) * wide;
      const z = (0.5 - (j + 0.5) / h) * deep;
      let light = board(x, boards.wide);
      const edge = Math.min(wide / 2 - Math.abs(x), deep / 2 - Math.abs(z));
      light *= 0.84 + 0.16 * ease(0, 0.5, edge);
      for (const t of standing) light *= shaded(t, x, z);
      if (sun) for (const t of panes) light *= sunny(t, sun, x, z);
      c.copy(color).multiplyScalar(light).convertLinearToSRGB();
      const k = (j * w + i) * 4;
      dots[k] = Math.min(255, c.r * 255);
      dots[k + 1] = Math.min(255, c.g * 255);
      dots[k + 2] = Math.min(255, c.b * 255);
      dots[k + 3] = 255;
    }
  return picture(dots, w, h);
}
