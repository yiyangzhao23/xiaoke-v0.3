// Where the player wants to look from, in words: the same as a hand does that
// drags the view. The words are in view.json; the view itself is in ../../view.
import type { Look } from "../../score/index.ts";
import { look, view, type Note } from "../book/index.ts";

// "from the side, closer x2". Nothing is given back if no word of it is known.
export function readView(input: unknown, note: Note): Look | undefined {
  if (typeof input !== "string") {
    note.ignored.push("the view, which is said in words");
    return undefined;
  }
  const all = look(input, view, "view", note);
  if (!all.length) return undefined;
  const out: Look = {};
  for (const { entry, amount, times = 1 } of all) {
    const { also: _, zh: __, rare: ___, say: ____, ...own } = entry;
    Object.assign(out, own);
    if (own.near) out.near = own.near * amount * times;
  }
  return out;
}
