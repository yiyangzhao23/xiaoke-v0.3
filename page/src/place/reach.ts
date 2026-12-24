// What the player's hand reaches in the room: the things that can be taken, and
// never her. The mouse is a point on a plane that faces the player, as far away
// as what was taken.
import type { LooseThings, Ray } from "@xiaoke/body";
import type { Reach, Spot } from "./hand.ts";
import type { Vec } from "./room/index.ts";

const add = (a: Vec, b: Vec, k = 1): Vec => [
  a[0] + k * b[0],
  a[1] + k * b[1],
  a[2] + k * b[2],
];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const zero: Vec = [0, 0, 0];

/**
 * What the hand can take. ray is the line of sight through a point of the window;
 * hers is where her joints are: what she hides is not reached.
 */
export function createReach(
  ray: (x: number, y: number) => Ray,
  things: () => LooseThings | undefined,
  hers: () => Vec[],
): Reach {
  let has: { id: string; at: Vec } | undefined;
  let faces: Vec = [0, 0, -1]; // the way the plane is looked at

  const found = (x: number, y: number) => things()?.under(ray(x, y), hers());
  // Where the mouse is on the plane through what was taken.
  function onPlane({ x, y }: { x: number; y: number }, through: Vec): Vec {
    const { from, way } = ray(x, y);
    const k = dot(add(through, from, -1), faces) / dot(way, faces);
    return add(from, way, k);
  }
  function speed(path: Spot[], through: Vec): Vec {
    const [a, b] = [path[0], path.at(-1)!];
    if (b.t - a.t < 0.008) return zero;
    const way = add(onPlane(b, through), onPlane(a, through), -1);
    return add(zero, way, 1 / (b.t - a.t));
  }

  return {
    under: (x, y) => !!found(x, y),
    take(x, y) {
      has = found(x, y);
      if (!has) return;
      faces = ray(x, y).way;
      things()!.hold(has.id, has.at);
    },
    lead(x, y) {
      if (has) things()?.hold(has.id, onPlane({ x, y }, has.at));
    },
    letGo(path) {
      if (!has) return;
      const { id, at } = has;
      has = undefined;
      // The mouse knows no depth: what is thrown upwards also goes away from
      // the player, and downwards it comes to them.
      const v = speed(path, at);
      const ahead = Math.hypot(faces[0], faces[2]) || 1;
      const away: Vec = [faces[0] / ahead, 0, faces[2] / ahead];
      const thrown: Vec = [v[0], v[1] * 0.6, v[2]];
      things()?.drop(id, add(thrown, away, 0.9 * v[1]));
    },
  };
}
