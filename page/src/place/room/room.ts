// The place she is in, built from its file (file.ts). It is made to cost little
// beside a game: its light is worked out once and is in its colours (light.ts).
// Its parts are in the files next to this one: the floor in boards.ts or round.ts,
// then walls.ts, lamps.ts and spots.ts.
import * as THREE from "three";
import type { Thing } from "@xiaoke/body";
import { joined, softSpot } from "@xiaoke/body/three-vrm";
import type { Light } from "../scene.ts";
import { boardsOf } from "./boards.ts";
import type { RoomFile, Vec } from "./file.ts";
import { createShine, lampsOf } from "./lamps.ts";
import { lightOn } from "./light.ts";
import { degree } from "./measure.ts";
import { open, roundOf } from "./round.ts";
import { createSpots, type Under } from "./spots.ts";
import { wallsOf } from "./walls.ts";

// The room is drawn first, then the shine of its lamps, then her.
const order = -3;

export type BuiltRoom = {
  /** All of it, to be put into the picture. */
  readonly object: THREE.Group;
  /** Its things, by their id. */
  readonly things: ReadonlyMap<string, THREE.Object3D>;
  /** What is seen past it, for a style sheet. */
  readonly around: string;
  /** Moves a thing: its middle, and how it is turned. */
  put(id: string, at: Vec, turn: readonly number[]): void;
  /** How she is, which its lamps show a little. */
  light(to: Light): void;
  /**
   * Before each picture: from where it is seen, what of her is above the floor,
   * and the time in seconds.
   */
  update(view: THREE.Vector3, her?: readonly Under[], seconds?: number): void;
  dispose(): void;
};

function floorOf(file: RoomFile, map: THREE.Texture) {
  const { wide, deep } = file.floor;
  const [w, d] = file.round ? [2 * open.far, 2 * open.far] : [wide, deep];
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map, transparent: !!file.round }),
  );
}

// What of her is below the floor stays unseen, also where the floor fades.
function hiderOf(floor: THREE.Mesh) {
  const hides = new THREE.MeshBasicMaterial({ colorWrite: false });
  const below = new THREE.Mesh(floor.geometry, hides);
  below.position.y = -0.002;
  return below;
}

function thingsOf(file: RoomFile, painted: THREE.Material) {
  const up = new THREE.Vector3(0, 1, 0);
  const things = new Map<string, THREE.Object3D>();
  for (const t of file.things) {
    const one = new THREE.Mesh(
      joined(t.shape, file.colors, (n) =>
        lightOn(n.applyAxisAngle(up, t.face * degree), file.sun),
      ),
      painted,
    );
    one.name = t.name;
    one.position.set(...t.at);
    one.rotation.y = t.face * degree;
    things.set(t.id, one);
  }
  return things;
}

const aroundOf = ({ round, around }: RoomFile) =>
  round
    ? `radial-gradient(ellipse 44% 60% at 50% 42%, ${round.behind}, transparent), ${around}`
    : around;

/** Builds the place that a file describes. */
export function createRoom(file: RoomFile): BuiltRoom {
  const object = new THREE.Group();
  object.name = file.name;
  const painted = new THREE.MeshBasicMaterial({ vertexColors: true });
  const map = file.round ? roundOf(file.round) : boardsOf(file);
  const floor = floorOf(file, map);
  object.add(floor);
  if (file.round) object.add(hiderOf(floor));
  const walls = file.round ? [] : wallsOf(file, painted);
  for (const { parts } of walls) object.add(...parts);
  const things = thingsOf(file, painted);
  for (const one of things.values()) object.add(one);
  const soft = softSpot();
  const lamps = lampsOf(file, soft);
  for (const { parts } of lamps) object.add(...parts);
  object.traverse((o) => (o.renderOrder ||= order));

  const shine = createShine();
  const spots = createSpots(object, soft);
  const loose = file.things.filter((t) => t.hold);
  const point = new THREE.Vector3();

  return {
    object,
    things,
    put(id, at, turn) {
      const one = things.get(id);
      const thing = file.things.find((t) => t.id === id);
      if (!one || !thing) return;
      one.quaternion.fromArray(turn);
      one.position.set(0, -thing.size[1] / 2, 0);
      one.position.applyQuaternion(one.quaternion).add(point.set(...at));
    },
    around: aroundOf(file),
    light: shine.light,
    update(view, her = [], seconds = 0) {
      const away = new Set<Thing>();
      for (const wall of walls)
        if (wall.outside(view)) for (const t of wall.at) away.add(t);
      for (const t of file.things) {
        const one = things.get(t.id);
        if (one) one.visible = !away.has(t);
      }
      const much = shine.at(seconds);
      for (const { thing, show } of lamps) show(!away.has(thing), much);
      if (file.round) floor.material.color.setScalar(0.76 + 2 * much);
      const under = loose.map((t) => ({
        at: new THREE.Vector3(...t.at),
        wide: 2 * Math.max(...t.size),
        dark: 0.4,
      }));
      spots([...under, ...her]);
    },
    dispose() {
      object.removeFromParent();
      object.traverse((o) => {
        if (!(o instanceof THREE.Mesh || o instanceof THREE.Sprite)) return;
        o.geometry.dispose();
        o.material.dispose();
      });
      map.dispose();
      soft.dispose();
    },
  };
}
