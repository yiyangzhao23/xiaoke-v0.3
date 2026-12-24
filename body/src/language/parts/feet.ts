// Reads what her feet do on a beat: "right", "left out", "right tap", or numbers. A
// whole dance as one text, "R L R R [R L]", is taken apart in ../line/items.ts.
import { isObject } from "../../json/index.ts";
import { clamp } from "../../maths/index.ts";
import type { Put, Tread } from "../../score/index.ts";
import { look, words, type Note } from "../book/index.ts";
import { number, plain } from "../text/index.ts";

const sides = ["left", "right"] as const;
const beside = (): Put => ({ out: 0, ahead: 0, up: 0, carries: true });

// Nothing is given back for what is no word of the feet: "turn 90", "apart".
export function readFeet(value: unknown, note: Note): Tread | undefined {
  const tread: Tread = {};
  if (isObject(value)) {
    for (const side of sides) {
      const v = value[side];
      if (v === undefined) continue;
      const put =
        Array.isArray(v) && v.every((n) => number(n) !== undefined)
          ? { ...beside(), ...placed(v.map(Number)) }
          : typeof v === "string"
            ? readFeet(`${side} ${v}`, note)?.[side]
            : undefined;
      if (put) tread[side] = put;
    }
    return tread.left || tread.right ? tread : undefined;
  }
  if (typeof value !== "string") return undefined;
  for (const piece of value.split(/[,;+，、；]|\band\b/)) {
    const which = /(^|\s)(left|right|both)(?=\s|$)/i
      .exec(piece)?.[2]
      .toLowerCase();
    const rest = piece
      .replace(/(^|\s)(left|right|both)(?=\s|$)/i, " ")
      .replace(/\b(foot|feet|leg|the|her|to)\b/gi, " ");
    const own: Note = { ignored: [], feel: note.feel };
    const said = plain(rest) ? look(rest, words.feet, "feet", own) : [];
    if (own.ignored.length) return undefined;
    if (said.some((w) => w.entry.air)) return { air: true };
    if (!which) return undefined;
    const put = beside();
    for (const { entry, amount, times } of said) {
      const more = placed(entry.put ?? [], amount * (times ?? 1));
      put.out += more.out;
      put.ahead += more.ahead;
      put.up += more.up;
      if (entry.carries === false) put.carries = false;
    }
    for (const side of sides)
      if (which === "both" || which === side) tread[side] = put;
  }
  return tread.left || tread.right ? tread : undefined;
}
// To its own side, up and ahead.
const placed = (
  [out = 0, up = 0, ahead = 0]: number[],
  k = 1,
): Omit<Put, "carries"> & { carries?: boolean } => ({
  out: clamp(out * k, -3, 3),
  up: clamp(up * k, 0, 1),
  ahead: clamp(ahead * k, -3, 3),
  ...(up > 0 && { carries: false }),
});
