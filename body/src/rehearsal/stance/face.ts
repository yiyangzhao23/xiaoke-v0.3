// Her face in a word: the one whose shapes are the most like hers at the moment.
// The words are those of score.json.
import language from "../../../data/score.json" with { type: "json" };
import type { Stand } from "./stand.ts";

type FaceWord = {
  shapes: Record<string, number>;
  preset: (string | number)[] | null; // a name, and how much of it
  lids?: number;
  rare?: boolean;
  zh: string;
};
const words: FaceWord[] = Object.values(language.face);

/** The word in Chinese, if one is like it at all. */
export function faceWord(s: Stand): string | undefined {
  // While she talks, her mouth belongs to the words.
  const counts = (name: string) => !s.talking || !/^(Mouth|Jaw)/.test(name);
  const shown = new Map<string, number>([
    ...Object.entries(s.face).filter(([name]) => counts(name)),
    ["lids", Math.min(...s.lids)],
  ]);
  const long = (of: Map<string, number>) => Math.hypot(...of.values());
  let best: string | undefined;
  let like = 0.93;
  for (const { shapes, preset, lids = 0, rare, zh } of words) {
    // A face with few shapes shows several words alike: the common one then.
    if (rare && !s.fine) continue;
    const own = new Map([["lids", lids]]);
    for (const [name, v] of s.fine
      ? Object.entries(shapes)
      : preset
        ? [preset as [string, number]]
        : [])
      if (counts(name))
        for (const n of name + "Left" in s.face
          ? [name + "Left", name + "Right"]
          : [name])
          own.set(n, v);
    // Closed eyes are said already, and a trace of a smile is only her.
    if (own.size < 2 || long(shown) < 0.4 * long(own)) continue;
    let same = 0;
    for (const [name, v] of own) same += v * (shown.get(name) ?? 0);
    same /= long(own) * long(shown);
    if (same <= like) continue;
    like = same;
    best = zh;
  }
  return best;
}
