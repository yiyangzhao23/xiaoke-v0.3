// Reads where her eyes go.
import { isObject } from "../../json/index.ts";
import type { Eyes } from "../../score/index.ts";
import { look, words, type Note } from "../book/index.ts";
import { number, present } from "../text/index.ts";

// "you", "up 0.5", [10, 5] or {"turn":10,"up":5}, in degrees. `base` is what they do
// now.
export function readEyes(
  value: unknown,
  note: Note,
  base?: Eyes,
): Eyes | undefined {
  if (typeof value === "string" && present.test(value)) return base;
  if (Array.isArray(value))
    return {
      to: "you",
      turn: number(value[0]) ?? 0,
      up: number(value[1]) ?? 0,
    };
  if (isObject(value))
    return {
      to: undefined,
      turn: number(value.turn) ?? 0,
      up: number(value.up) ?? 0,
    };
  if (typeof value !== "string") return undefined;
  const eyes: Eyes = { to: undefined, turn: 0, up: 0 };
  for (const { entry, amount } of look(value, words.eyes, "eyes", note)) {
    if (entry.to) eyes.to = entry.to;
    if (entry.sign) eyes.sign = true;
    eyes.turn += (entry.turn ?? 0) * amount;
    eyes.up += (entry.up ?? 0) * amount;
    if (entry.lids) eyes.lids = entry.lids * amount;
  }
  return eyes;
}
