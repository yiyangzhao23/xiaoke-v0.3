// The soft dark spots on the floor under what moves: her feet and hips, and the
// loose things. What stands still has darkened the floor beforehand (boards.ts).
import * as THREE from "three";

/** What casts a soft spot, how broad it is, and how dark. */
export type Under = {
  readonly at: THREE.Vector3;
  readonly wide: number;
  readonly dark: number;
};

/** Puts one spot under each, in the room. soft is the picture of a spot. */
export function createSpots(
  room: THREE.Object3D,
  soft: THREE.Texture,
): (all: readonly Under[]) => void {
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const spots: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  function make() {
    const s = new THREE.Mesh(
      flat,
      new THREE.MeshBasicMaterial({
        map: soft,
        color: 0x10181a,
        transparent: true,
        depthWrite: false,
      }),
    );
    s.renderOrder = -1; // before what of her is seen through
    room.add(s);
    return s;
  }
  return (all) => {
    all.forEach(({ at, wide, dark }, k) => {
      const spot = (spots[k] ??= make());
      // Higher up, it is broader and paler.
      const up = Math.max(0, at.y);
      spot.material.opacity = dark * Math.max(0, 1 - up);
      spot.visible = spot.material.opacity > 0.01;
      spot.scale.setScalar(wide * (1 + 0.8 * up));
      // Above the rug, below the soles.
      spot.position.set(at.x, 0.014 + 0.0005 * k, at.z);
    });
    for (const spot of spots.slice(all.length)) spot.visible = false;
  };
}
