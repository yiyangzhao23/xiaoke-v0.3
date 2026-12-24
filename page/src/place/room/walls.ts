// The walls of a room. Each shows only from inside, so that none is ever before
// her. From outside one sees the floor go on, and what stands at that wall and is
// high goes away with it.
import * as THREE from "three";
import type { Furniture, Walled } from "./file.ts";
import { lightOn } from "./light.ts";
import { degree } from "./measure.ts";

// Higher than this at a wall, and a thing would hide her from outside it.
const low = 1.2;
// So far the floor goes on outside, in metres.
const beyond = 4;

/** The way out through a wall, along x or along z. */
type Side = { readonly x: number; readonly z: number };
const sides: readonly Side[] = [
  { x: 0, z: -1 },
  { x: 0, z: 1 },
  { x: -1, z: 0 },
  { x: 1, z: 0 },
];

export type Wall = {
  /** To be put into the room: the wall and the floor outside it. */
  readonly parts: readonly THREE.Object3D[];
  /** What stands at it and is high. */
  readonly at: readonly Furniture[];
  /** Shows the floor outside if it is seen from there, and says whether it is. */
  outside(view: THREE.Vector3): boolean;
};

// The floor outside a wall, for whoever looks from there: it goes on towards
// them and is lost in what is around.
function apronOf(file: Walled, long: number): THREE.BufferGeometry {
  const board = new THREE.Color(file.boards.color).multiplyScalar(0.84);
  const lost = new THREE.Color(file.around);
  const [a, b] = [long / 2, long / 2 + beyond];
  const g = new THREE.BufferGeometry();
  const at = [-a, 0, 0, a, 0, 0, b, 0, -beyond, -b, 0, -beyond];
  g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
  const colors = [board, board, lost, lost].flatMap((c) => c.toArray());
  g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return g;
}

/** Whether a thing stands at that wall and would hide her from outside. */
function hides(t: Furniture, { x, z }: Side, far: number): boolean {
  const [w, , d] = t.size;
  const f = t.face * degree;
  const reach = x
    ? Math.abs(Math.cos(f)) * w + Math.abs(Math.sin(f)) * d
    : Math.abs(Math.sin(f)) * w + Math.abs(Math.cos(f)) * d;
  const gap = far - (x * t.at[0] + z * t.at[2]) - reach / 2;
  return gap < 0.15 && t.at[1] + t.size[1] > low;
}

function wallAt(file: Walled, side: Side, painted: THREE.Material): Wall {
  const { x, z } = side;
  const { wide, deep } = file.floor;
  const { high, color } = file.walls;
  const far = (x ? wide : deep) / 2;
  const long = x ? deep : wide;
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(long, high),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(
        lightOn(new THREE.Vector3(-x, 0, -z), file.sun),
      ),
    }),
  );
  wall.rotation.y = Math.atan2(-x, -z);
  wall.position.set((x * wide) / 2, high / 2, (z * deep) / 2);
  const apron = new THREE.Mesh(apronOf(file, long), painted);
  apron.rotation.y = wall.rotation.y;
  apron.position.set(wall.position.x, 0, wall.position.z);
  return {
    parts: [wall, apron],
    at: file.things.filter((t) => hides(t, side, far)),
    outside: (view) => (apron.visible = x * view.x + z * view.z > far),
  };
}

/** The four walls. painted is the material that shows the colours of a shape. */
export const wallsOf = (file: Walled, painted: THREE.Material): Wall[] =>
  sides.map((side) => wallAt(file, side, painted));
