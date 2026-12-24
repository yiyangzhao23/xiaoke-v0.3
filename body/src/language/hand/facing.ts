// Reads which way something of a hand looks: its palm, its fingertips or its elbow.
// A direction has x to that hand's own side, y up, z towards the viewer.
import { add, times, unit, vec, type Vec } from "../../maths/index.ts";
import type { Side, Touch } from "../../score/index.ts";
import { facing, type Note } from "../book/index.ts";
import { number, plain } from "../text/index.ts";

// "in+up", or three numbers. `where` names it in what is said back.
export function readFacing(
  value: unknown,
  where: string,
  note: Note,
  side?: Side,
): Vec | undefined {
  if (Array.isArray(value) && value.length === 3)
    return unit(
      vec((k) => number(value[k]) ?? 0),
      [0, 0, 1],
    );
  if (typeof value !== "string") return undefined;
  let sum: Vec = [0, 0, 0];
  let any = false;
  for (const word of value.split(/[^A-Za-z]+/)) {
    const entry = facing.get(plain(word));
    if (entry) {
      const [x, y, z] = entry.to;
      // Her left is outward for her left hand and inward for her right hand.
      const to: Vec = entry.hers && side !== "left" ? [-x, y, z] : entry.to;
      sum = add(sum, any ? times(to, 0.75) : to);
      any = true;
    } else if (word) note.ignored.push(`${where} "${word}"`);
  }
  return any ? unit(sum, [0, 0, 1]) : undefined;
}

// How a hand is by itself at a place or in a shape, as its word has it.
export type Ways = { palm?: Vec; tips?: Vec; elbow?: Vec; touch?: Touch };
export function waysOf(entry: {
  palm?: unknown;
  tips?: unknown;
  elbow?: unknown;
  touch?: Touch;
}): Ways {
  const quiet: Note = { ignored: [], feel: {} };
  return {
    palm: readFacing(entry.palm, "", quiet),
    tips: readFacing(entry.tips, "", quiet),
    elbow: readFacing(entry.elbow, "", quiet),
    touch: entry.touch,
  };
}
