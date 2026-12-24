// The words for places a hand can be at. Those on her own body are in score.json;
// a thing that she wears is called by its name.
import language from "../../../data/score.json" with { type: "json" };
import { size, sub, type Vec } from "../../maths/index.ts";

const words: Record<string, { zh: string; say?: string } | undefined> =
  language.at;

/** The word for a place on her own body. */
export const placeWord = (name: string): string | undefined =>
  words[name]?.say ?? words[name]?.zh;
/** At a place of her own body, or at a thing that she has on her. */
export const at = (name: string): string => {
  const word = placeWord(name);
  if (!word) return `碰着${name}`;
  return /在/.test(word) ? word : `在${word}`;
};

/** The name of the nearest place that is not further than that. */
export function nearest(
  places: { name: string; point: Vec }[],
  to: Vec,
  within: number,
): string | undefined {
  let best: string | undefined;
  for (const { name, point } of places) {
    const far = size(sub(point, to));
    if (far > within) continue;
    within = far;
    best = name;
  }
  return best;
}
