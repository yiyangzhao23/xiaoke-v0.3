// The things she has with her in any room: what they are is in
// body/data/belongings.json, and another one is new data there. They lie nowhere;
// she gets them out from behind her back (arms/holding.ts).
import data from "../../data/belongings.json" with { type: "json" };
import { checked, isObject, isString, listOf } from "../json/index.ts";
import type { Quat, Vec } from "../maths/index.ts";
import { isPart, ownFields, type Own, type Part } from "../room/index.ts";

export type Belonging = Own & { shape: Part[] };
type Belongings = {
  colors: Record<string, string>;
  things: Belonging[];
};

const isColors = (v: unknown): v is Belongings["colors"] =>
  isObject(v) && Object.values(v).every(isString);
const isThings = (v: unknown): v is Belonging[] =>
  Array.isArray(v) &&
  v.every((thing: unknown) =>
    checked<Belonging>("belongings.json, a thing", thing, {
      ...ownFields,
      shape: listOf(isPart),
    }),
  );
// All of them, and the colours that their parts name.
export const belongings = checked<Belongings>("belongings.json", data, {
  colors: isColors,
  things: isThings,
});
// The one with that id.
export const belonging = (id: string): Belonging => {
  const found = belongings.things.find((t) => t.id === id);
  if (!found) throw new Error(`she has no ${id}`);
  return found;
};

// A thing that is in her hands: where the middle of its foot is in the room,
// and how it is turned, from standing upright with its front to +z.
export type Held = {
  id: string;
  at: Vec;
  turn: Quat;
  // What is on its page, and how many metres of its lines (drawing/). It may
  // grow while she draws.
  page?: { svg: string; long: number };
};
