// The room she lives in, as data: the floor and the things on it. Another room is
// another file and no new code.
//
// Metres. The middle of the floor is 0, 0; x goes to her left when she faces the
// first view, y up, z towards the first view. A way to face is in degrees: 0 is
// towards the first view, 90 to where x goes.
import type { Quat, Vec } from "../maths/index.ts";
import type { Fingers } from "../score/index.ts";

export type Room = {
  name: string;
  floor: { wide: number; deep: number }; // along x and along z
  start: { at: readonly [number, number]; face: number }; // x and z
  things: Thing[];
};

// A thing, and what it is good for, wherever it is. The places on it, for a seat
// or a hand, are its own: from the middle of its foot, before it is turned.
export type Own = {
  id: string;
  name: string;
  also?: string[]; // what else it may be called
  size: Vec; // width, height, depth
  solid?: boolean; // she goes round it
  sit?: { at: Vec; face: number }; // where her seat comes, and where she faces
  top?: number; // how high something is that is put on it
  hold?: Grip[]; // where hands take it, one for each that it needs
  page?: { at: Vec; turn: Quat; size: readonly [number, number] }; // to draw on
  tip?: Vec; // the point that does the work: of a pen, of a light stick
  mass?: number; // kilograms
};
// How a hand has it. The palm looks this way and the fingers point that way, in
// the thing's own axes; for one hand it is said for her right one, and the left
// is its mirror image.
export type Grip = { at: Vec; palm: Vec; tips: Vec; fingers: Fingers };
// Something in the room.
export type Thing = Own & {
  at: Vec; // the middle of its foot; y is 0 for what stands on the floor
  face: number;
};

// One simple body of a thing: `at` is the middle of its underside, before `turn`
// (in degrees) turns it about that point.
export type Part = {
  at?: Vec;
  turn?: Vec;
  color: string; // a name in the file's colours
  glows?: boolean; // bright by itself
} & (
  | { box: Vec; soft?: number } // wide, high, deep; how round its edges are
  | { ball: Vec }
  | { round: Vec; open?: boolean } // radius below, above, height
  | { ring: readonly [number, number] } // radius, and that of the tube; it stands
);

// How far a point is from the edge of a thing on the floor; 0 on or under it.
export function away(t: Thing, x: number, z: number) {
  const a = (t.face * Math.PI) / 180;
  const [dx, dz] = [x - t.at[0], z - t.at[2]];
  const along = Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) - t.size[0] / 2;
  const deep = Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) - t.size[2] / 2;
  return Math.hypot(Math.max(0, along), Math.max(0, deep));
}
// One is beside a thing, or stands on it if it lies flat, as a rug does.
export const beside = (t: Thing) => t.size[1] >= 0.05 || !!t.hold;
// What a thing lies on, if not on the floor.
export const holder = ({ things }: Pick<Room, "things">, t: Thing) =>
  things.find(
    (under) =>
      t !== under &&
      under.top !== undefined &&
      Math.abs(t.at[1] - under.at[1] - under.top) < 0.05 &&
      away(under, t.at[0], t.at[2]) === 0,
  );
// The thing somebody means: by its name, or by a name that is in the words, as
// in "书架前面". The longest one counts.
export function thingOf({ things }: Room, words: string): Thing | undefined {
  let found: Thing | undefined;
  let long = 0;
  for (const t of things)
    for (const name of [t.id, t.name, ...(t.also ?? [])])
      if (words === name) return t;
      else if (words.includes(name) && name.length > long)
        [found, long] = [t, name.length];
  return found;
}
