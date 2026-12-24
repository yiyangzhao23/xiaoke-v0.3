// What a room file says, and the rooms there are. Another place is another file in
// rooms/ and a line in `files`. Metres, x to her left when she faces the first
// view, y up, z towards that view. The middle of the floor is at 0, 0.
import type { Part, Room, Thing } from "@xiaoke/body";
import homeFile from "../rooms/home.json" with { type: "json" };
import stageFile from "../rooms/stage.json" with { type: "json" };

export type Vec = readonly [x: number, y: number, z: number];

/** A thing in a room, with the shape that it is drawn with. */
export type Furniture = Thing & { shape: Part[]; window?: boolean };

type Base = Omit<Room, "things"> & {
  colors: Record<string, string>;
  around: string; // what is seen past it
  things: Furniture[];
};
export type Walled = Base & {
  round?: undefined;
  walls: { high: number; color: string };
  boards: { wide: number; color: string }; // of the floor, along z
  sun?: Vec; // the way the light falls in at the windows
};
// Without walls the floor is a round of light, with thin rings by which one sees
// how far she goes, and there is a light behind her.
export type Open = Base & {
  round: { color: string; line: string; behind: string };
  sun?: undefined;
};
export type RoomFile = Walled | Open;

const files = { stage: stageFile, room: homeFile };
export type Place = keyof typeof files;

// Of a JSON file TypeScript sees only text and lists of numbers. That each file is
// a room is said here, once, and page/test/room.test.mjs looks whether it is true.
const roomOf = (json: unknown) => json as RoomFile;

/** Where she can be. She is on the stage if nobody says otherwise. */
export const places: Readonly<Record<Place, RoomFile>> = {
  stage: roomOf(files.stage),
  room: roomOf(files.room),
};
