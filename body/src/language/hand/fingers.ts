// Reads the shape of a hand: a word, five numbers, or a word with exact values.
import { isObject } from "../../json/index.ts";
import { clamp } from "../../maths/index.ts";
import type { Fingers, Touch } from "../../score/index.ts";
import {
  fingers as shapeWords,
  look,
  words,
  type Note,
} from "../book/index.ts";
import { number } from "../text/index.ts";
import { waysOf } from "./facing.ts";

// Five numbers from the thumb to the little finger: 0 bent, 9 straight.
export function readDigits(value: unknown): Fingers["straight"] | undefined {
  const each = Array.isArray(value)
    ? value.map(number)
    : /^\s*\d{5}\s*$/.test(String(value))
      ? [...String(value).trim()].map(Number)
      : [];
  if (each.length !== 5 || each.includes(undefined)) return undefined;
  const straight = (k: number) => clamp((each[k] ?? 0) / 9, 0, 1);
  return [straight(0), straight(1), straight(2), straight(3), straight(4)];
}

// A shape as its word has it, or a word with what a line writes over it.
type Shape = Record<string, unknown> & { zh?: string; touch?: Touch };
function fingersOf(entry: Shape, straight: Fingers["straight"]): Fingers {
  const fine = (name: string) => clamp(number(entry[name]) ?? 0, -1, 1.5);
  return {
    straight,
    name: entry.zh,
    fan: fine("fan"),
    pinch: fine("pinch"),
    hook: fine("hook"),
    opposed: fine("opposed"),
    sign: !!entry.sign,
    meets: entry.at === "hand" || undefined,
    ...waysOf(entry),
  };
}

// Nothing is given back for what is no shape; the note says so.
export function readFingers(value: unknown, note: Note): Fingers | undefined {
  if (value === null) return undefined;
  const lost = (): undefined => void note.ignored.push("fingers");
  // A shape with exact values: {"shape":"V","fan":0.4} or {"digits":"09900"}.
  if (isObject(value)) {
    const base = value.shape ?? value.name ?? value.word;
    const word =
      typeof base === "string"
        ? look(base, words.fingers, "fingers", note).at(-1)?.entry
        : undefined;
    const straight = readDigits(value.digits) ?? readDigits(word?.digits);
    return straight ? fingersOf({ ...word, ...value }, straight) : lost();
  }
  const digits = readDigits(value);
  if (digits) return counted(digits);
  if (typeof value !== "string" && typeof value !== "number") return lost();
  const word = look(String(value), words.fingers, "fingers", note).at(-1);
  const straight = readDigits(word?.entry.digits);
  return word && straight && fingersOf(word.entry, straight);
}
// Some fingers up and some not are held up to be seen.
function counted(straight: Fingers["straight"]): Fingers {
  const up = straight.filter((d) => d > 0.55).length;
  return {
    straight,
    fan: up > 1 ? 0.8 : 0,
    ...{ pinch: 0, hook: 0, opposed: 0 },
    sign: up > 0 && up < 5,
  };
}

// The shapes of a hand, by name.
export type NamedShape = {
  name: string;
  zh: string;
  rare: boolean;
  fingers: Fingers;
};
export const shapes: NamedShape[] = Object.entries(shapeWords).flatMap(
  ([name, entry]) => {
    const straight = readDigits(entry.digits);
    if (!straight) throw new Error(`score.json, fingers, "${name}": "digits"`);
    const { zh, rare = false } = entry;
    return [{ name, zh, rare, fingers: fingersOf(entry, straight) }];
  },
);
