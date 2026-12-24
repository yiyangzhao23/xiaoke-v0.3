// What she is to draw, as the inside of an SVG. The strokes in it are found in
// ../../items/drawing.
import { clamp } from "../../maths/index.ts";

// SVG, only the d of a path, or words to write; "" is to put the board away.
// Nothing is given back for a drawing of which no part is finished.
export function readDrawing(value: unknown): string | undefined {
  const text = [value]
    .flat()
    .filter((v) => typeof v === "string")
    .join("")
    .trim();
  if (!text) return "";
  if (text.includes("<"))
    return /<(path|line|poly|rect|circle|ellipse|text)[^<>]*>/i.test(text)
      ? text
      : undefined;
  if (/^[Mm][\s\d.,+\-A-Za-z]*\d[\s\dZz.]*$/.test(text))
    return `<path d="${text}"/>`;
  return written(text.split(/\n|\\n/).slice(0, 5));
}

// Words, as large as the page has room for. A Chinese character is as wide as it is
// high, another letter about half.
function written(lines: string[]): string {
  const wide = Math.max(
    ...lines.map((l) =>
      [...l].reduce((n, c) => n + (c > "\u2e80" ? 1 : 0.58), 0),
    ),
  );
  const high = clamp(Math.min(88 / wide, 80 / lines.length / 1.2), 6, 46);
  const clean = (l: string) => l.replace(/[<>&"]/g, "");
  return lines
    .map(
      (l, i) =>
        `<text x="50" y="${50 + (i - (lines.length - 1) / 2) * high * 1.2 + high * 0.36}" font-size="${high}" text-anchor="middle">${clean(l)}</text>`,
    )
    .join("");
}
