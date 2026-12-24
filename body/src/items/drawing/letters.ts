// Words in a drawing. They are shown in a font; the pen only goes along with them.
import { among, lookOf, plain, type Around, type Said } from "./attributes.ts";
import type { Point, Shape } from "./kinds.ts";
import { penOn } from "./pen-way.ts";
import { numbers, then } from "./turn.ts";

// How wide a letter is, for its height.
const wideAs = (letter: string) => (/[\u2e80-\uffff]/.test(letter) ? 1 : 0.55);

// Words are written where they stand; the pen goes up and down once for each
// letter.
export function letters(
  text: string,
  own: Said,
  around: Around,
): { runs: Point[][]; shape: Shape } {
  const each = [...text];
  const { look } = around;
  const size = parseFloat(look.get("font-size") ?? "16") || 16;
  const first = (name: string) => numbers(own.get(name))[0] ?? 0;
  const middle = /middle|central/.test(look.get("dominant-baseline") ?? "");
  const x = first("x") + first("dx");
  const y = first("y") + first("dy") + (middle ? 0.35 * size : 0);
  const to = then(around.turn, [size, 0, 0, size, x, y]);
  const from = among(look.get("text-anchor"), ["middle", "end"]) ?? "start";
  const whole = each.reduce((n, l) => n + wideAs(l), 0);
  const pen = penOn(to);
  let at = -whole * { start: 0, middle: 0.5, end: 1 }[from];
  pen.from(at, -0.75);
  for (const letter of each) {
    pen.line(at + 0.3 * wideAs(letter), 0);
    pen.line((at += wideAs(letter)), -0.75);
  }
  const shape = lookOf(around);
  const weight = look.get("font-weight") ?? "";
  return {
    runs: pen.runs,
    shape: {
      ...shape,
      ink: look.has("stroke") ? shape.ink : undefined,
      fill: look.has("fill") ? shape.fill : plain,
      words: {
        ...{ text, to, from },
        bold: weight === "bold" || parseInt(weight) >= 600,
        slanted: /italic|oblique/.test(look.get("font-style") ?? ""),
      },
    },
  };
}
