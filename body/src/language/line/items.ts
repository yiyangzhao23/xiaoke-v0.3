// A part of a line that is written as a list: the lists taken out of a line, and
// their items with how long each lasts. They become steps in tracks.ts.
import { isObject } from "../../json/index.ts";
import { number, plain } from "../text/index.ts";
import type { Line } from "./fields.ts";

const parts = [
  ...["both", "left", "right", "head", "body", "feet"],
  ...["eyes", "face", "do"],
];
// Numbers belong to one value, like a place or a turn; a list has none.
const isList = (v: unknown): v is unknown[] =>
  Array.isArray(v) && v.length > 0 && !v.some((x) => typeof x === "number");

export type List = { part: string; items: unknown[] };
// Takes the lists out of a line: they are no longer in it afterwards.
export function listsOf(line: Line): List[] {
  const lists: List[] = [];
  for (const part of parts) {
    const items = (part === "feet" && patternOf(line.feet)) || line[part];
    if (!isList(items)) continue;
    lists.push({ part, items });
    delete line[part];
  }
  return lists;
}

// An item: what it is, and how many beats it lasts when it says so. Items in
// brackets share the time of one, and "~" is the one before, going on.
export type Item = { value: unknown; beats?: number; goesOn?: boolean };
export function itemsOf(items: unknown[], share?: number): Item[] {
  return items.slice(0, 64).flatMap((value): Item[] => {
    if (isList(value)) return itemsOf(value, (share ?? 1) / value.length);
    if (isObject(value)) {
      const name = Object.keys(value).find((n) =>
        /^(for|hold|beats|seconds)$/.test(plain(n)),
      );
      const beats = name && number(value[name]);
      const { [name ?? ""]: _, ...rest } = value;
      return [{ value: rest, beats: beats ? beats * (share ?? 1) : share }];
    }
    // "nod@2" is two beats of "nod".
    const [, word = "", count] =
      /^(.*?)\s*(?:@\s*([\d.]+))?$/s.exec(String(value ?? "")) ?? [];
    const beats = count ? Number(count) * (share ?? 1) : share;
    if (word === "~" || word === "_") return [{ value, beats, goesOn: true }];
    return [{ value: value === null ? null : word, beats }];
  });
}

// A whole dance of her feet as one text: "R L R R [R L] R@2 ~ B ^".
const pattern =
  /^[\sRLB^~_|,\-\[\]]*([RLB^][\s\]|,]*(@\s*[\d.]+)?[\sRLB^~_|,\-\[\]]*)+$/i;
const names: Record<string, string> = {
  ...{ r: "right", l: "left", b: "both", "^": "air", _: "~", "-": "~" },
};
// The items of such a pattern, or nothing if it is none.
function patternOf(value: unknown): unknown[] | undefined {
  if (typeof value !== "string" || !pattern.test(value)) return undefined;
  const signs = value.match(/[\[\]]|[RLB^~_-](\s*@\s*[\d.]+)?/gi) ?? [];
  let i = 0;
  const list = (): unknown[] => {
    const all: unknown[] = [];
    while (i < signs.length) {
      const sign = signs[i++];
      if (sign === "]") return all;
      if (sign === "[") all.push(list());
      else {
        const name = sign[0].toLowerCase();
        all.push((names[name] ?? name) + sign.slice(1).replace(/\s/g, ""));
      }
    }
    return all;
  };
  return list();
}
