// How she is, shown a little by the lamps of her room, or by the floor of an open
// place. The opening in the cocoon before she is there is in ../scene.ts.
import * as THREE from "three";
import type { Part, Thing } from "@xiaoke/body";
import type { Light } from "../scene.ts";
import type { RoomFile } from "./file.ts";

// How much the lamps shine, or the floor of an open place: as she is, but so
// little that it is no signal. While she thinks it swells and sinks, once in so
// many seconds.
const shine: Record<Light, number> = {
  closed: 0.12,
  rest: 0.12,
  listen: 0.19,
  think: 0.12,
  speak: 0.14,
  away: 0.08,
};
const swell = { by: 0.035, lasts: 4.6 };

/** After the room (-3) and before her. */
const order = -2;

export type Lamp = {
  readonly thing: Thing; // what it is a part of
  readonly parts: readonly THREE.Object3D[]; // to be put into the room
  show(on: boolean, much: number): void;
};

// The shine of a lamp, around it and on the floor below it: light on the room
// that is drawn already, and before her. Nothing touches it.
function lampOf(
  thing: Thing,
  part: Part,
  color: string,
  map: THREE.Texture,
): Lamp {
  const look = { map, color, depthWrite: false, depthTest: false };
  const light = { ...look, blending: THREE.AdditiveBlending };
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({ ...light, transparent: false }),
  );
  halo.scale.setScalar(1.8);
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.6).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ ...light, depthTest: true }),
  );
  const [x, y, z] = thing.at;
  halo.position.set(x, y + (part.at?.[1] ?? 0), z);
  pool.position.set(x, 0.012, z);
  for (const o of [halo, pool]) {
    o.renderOrder = order;
    o.raycast = () => {};
  }
  return {
    thing,
    parts: [halo, pool],
    show(on, much) {
      halo.visible = pool.visible = on;
      halo.material.opacity = much;
      pool.material.opacity = 0.6 * much;
    },
  };
}

/** Everything in the room that glows, but for its windows. soft is a round spot. */
export const lampsOf = (file: RoomFile, soft: THREE.Texture): Lamp[] =>
  file.things.flatMap((thing) =>
    thing.shape
      .filter((part) => part.glows && !thing.window)
      .map((part) => lampOf(thing, part, file.colors[part.color], soft)),
  );

export type Shine = {
  /** How she is from now on. */
  light(to: Light): void;
  /** How much shines at that time, in seconds. It changes slowly. */
  at(seconds: number): number;
};

/** How much shines, as she is. */
export function createShine(): Shine {
  let state: Light = "rest";
  let much = shine.rest;
  let last = 0;
  return {
    light: (to) => void (state = to),
    at(seconds) {
      const wave = Math.sin((seconds * 2 * Math.PI) / swell.lasts);
      const to = shine[state] + (state === "think" ? swell.by * wave : 0);
      const dt = Math.min(0.1, Math.max(0, seconds - last));
      last = seconds;
      much += (to - much) * (1 - Math.exp(-2.2 * dt));
      return much;
    },
  };
}
