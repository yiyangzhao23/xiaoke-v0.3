// The light of a room is worked out once, while it is built, and is in its
// colours. The lights of the scene are set for her from the front and leave it
// alone. The shine of the lamps, which changes, is in lamps.ts.
import * as THREE from "three";
import type { Vec } from "./file.ts";

/**
 * How bright a surface is that looks this way: from above, and from where the
 * light comes in.
 */
export function lightOn(n: THREE.Vector3, sun: Vec = [0, -1, 0]): number {
  const [x, y, z] = sun;
  const at = -(n.x * x + n.y * y + n.z * z) / Math.hypot(x, y, z);
  return 0.72 + 0.12 * n.y + 0.16 * at;
}

/** A picture for the floor, made dot by dot: red, green, blue and how solid. */
export function picture(
  dots: Uint8Array<ArrayBuffer>,
  w: number,
  h: number,
): THREE.DataTexture {
  const map = new THREE.DataTexture(dots, w, h);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}
