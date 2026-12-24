// Things made of a few simple bodies, from their data: those of a room and those
// she has with her.
import {
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  DataTexture,
  Euler,
  LinearFilter,
  Matrix4,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { clamp, degree } from "../../maths/index.ts";
import type { Part } from "../../room/index.ts";

function bodyOf(part: Part): BufferGeometry {
  if ("ball" in part) {
    const [w, h, d] = part.ball;
    return new SphereGeometry(0.5, 18, 12)
      .scale(w, h, d)
      .translate(0, h / 2, 0);
  }
  if ("round" in part) {
    const [below, above, h] = part.round;
    const body = new CylinderGeometry(above, below, h, 22, 1, part.open);
    return body.translate(0, h / 2, 0);
  }
  if ("ring" in part) {
    const [r, tube] = part.ring;
    return new TorusGeometry(r, tube, 6, 16).translate(0, r + tube, 0);
  }
  const [w, h, d] = part.box;
  return (
    part.soft
      ? new RoundedBoxGeometry(w, h, d, 2, part.soft)
      : new BoxGeometry(w, h, d)
  ).translate(0, h / 2, 0);
}

/**
 * All parts in one body, with their colours in it: a thing is drawn at once. For
 * what stands still, `light` says how bright a surface is that looks that way,
 * and that is in its colours; without it the lights of the scene do it.
 */
export function joined(
  parts: readonly Part[],
  colors: Record<string, string>,
  light?: (normal: Vector3) => number,
): BufferGeometry {
  const normal = new Vector3();
  return mergeGeometries(
    parts.map((part) => {
      const body = bodyOf(part);
      const g = body.index ? body.toNonIndexed() : body;
      g.deleteAttribute("uv");
      const [x, y, z] = (part.turn ?? [0, 0, 0]).map((v) => v * degree);
      const [ax, ay, az] = part.at ?? [0, 0, 0];
      g.applyMatrix4(
        new Matrix4()
          .makeRotationFromEuler(new Euler(x, y, z))
          .setPosition(ax, ay, az),
      );
      if (!colors[part.color]) throw new Error(`no colour ${part.color}`);
      const rgb = new Color(colors[part.color]).toArray();
      const normals = g.getAttribute("normal");
      const all = new Float32Array(normals.count * 3);
      for (let i = 0; i < normals.count; i++) {
        const much =
          light && !part.glows
            ? light(normal.fromBufferAttribute(normals, i))
            : 1;
        for (let k = 0; k < 3; k++) all[i * 3 + k] = rgb[k] * much;
      }
      if (light) g.deleteAttribute("normal");
      g.setAttribute("color", new BufferAttribute(all, 3));
      return g;
    }),
  );
}

/** A soft spot, strongest in the middle: dark under things, light at a lamp. */
export function softSpot(): DataTexture {
  const n = 64;
  const dots = new Uint8Array(n * n * 4).fill(255);
  for (let i = 0; i < n * n; i++) {
    const far = Math.hypot((i % n) - 31.5, Math.floor(i / n) - 31.5) / 32;
    const r = clamp(far, 0, 1);
    dots[i * 4 + 3] = 255 * (1 - r * r * (3 - 2 * r));
  }
  const map = new DataTexture(dots, n, n);
  map.magFilter = map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}
