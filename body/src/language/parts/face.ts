// Reads what her face does: words, words with numbers, or single shapes of a face.
import { isObject } from "../../json/index.ts";
import type { Face, Side } from "../../score/index.ts";
import { look, words, type FaceWord, type Note } from "../book/index.ts";
import { number, plain, present } from "../text/index.ts";

const rawShape = /^(Brow|Eye|Cheek|Nose|Jaw|Mouth|Tongue)[A-Z]/;

// "smile 0.4, shy", {"smile":0.4} or {"MouthPucker":0.6}. `base` is what it does now.
export function readFace(
  value: unknown,
  note: Note,
  base?: Face,
): Face | undefined {
  if (value === null || value === undefined) return undefined;
  const face: Face = { shapes: {}, presets: {}, lids: 0 };
  if (typeof value === "string") {
    if (present.test(value)) {
      Object.assign(face.shapes, base?.shapes);
      Object.assign(face.presets, base?.presets);
      face.lids = base?.lids ?? 0;
    }
    const text = value.replace(present, " ");
    for (const w of look(text, words.face, "face", note))
      put(face, w.entry, w.amount, w.side);
  } else if (isObject(value))
    for (const [name, v] of Object.entries(value)) {
      const entry = words.face.get(plain(name));
      const raw = name.charAt(0).toUpperCase() + name.slice(1);
      const n = number(v) ?? 1;
      if (entry) put(face, entry, n);
      else if (rawShape.test(raw)) face.shapes[raw] = n;
      else note.ignored.push(`face "${name}"`);
    }
  return face;
}

// One more word on it, so strong.
function put(face: Face, entry: FaceWord, much: number, side?: Side) {
  const { shapes, presets } = face;
  for (const [name, v] of Object.entries(entry.shapes ?? {}))
    shapes[name] = (shapes[name] ?? 0) + v * much;
  if (entry.preset) {
    const [name, v] = entry.preset;
    presets[name] = (presets[name] ?? 0) + v * much;
  }
  face.lids = Math.max(face.lids, (entry.lids ?? 0) * much);
  if (entry.wink) face.wink = side ?? "either";
  if (entry.sign) face.sign = true;
}
