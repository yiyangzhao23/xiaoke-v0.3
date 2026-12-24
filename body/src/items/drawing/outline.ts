// The shapes of SVG that have an outline, as the way of a pen.
import type { Said } from "./attributes.ts";
import type { Point, Turn } from "./kinds.ts";
import { drawPath } from "./path.ts";
import { penOn } from "./pen-way.ts";
import { numbers } from "./turn.ts";

// The names of these shapes.
export const outlined = "path line polyline polygon rect circle ellipse".split(
  " ",
);
// The way of a pen round the shape of that name. `box` is what is seen of the
// drawing, for sizes in %.
export function outline(
  name: string,
  own: Said,
  turn: Turn,
  box: readonly number[],
): Point[][] {
  const pen = penOn(turn);
  const v = (key: string, instead = 0) => {
    const s = own.get(key) ?? "";
    const n = parseFloat(s);
    if (Number.isNaN(n)) return instead;
    if (!s.endsWith("%")) return n;
    return (n / 100) * box[/^(y|cy|height|ry|y1|y2)$/.test(key) ? 3 : 2];
  };
  const round = (rx: number, ry: number) => {
    if (rx <= 0 || ry <= 0) return;
    const at: Point = [v("cx"), v("cy")];
    pen.from(at[0], at[1] - ry);
    pen.arc(at, rx, ry, 0, -Math.PI / 2, 1.5 * Math.PI);
  };
  if (name === "path") drawPath(pen, own.get("d") ?? "");
  else if (name === "line") {
    pen.from(v("x1"), v("y1"));
    pen.line(v("x2"), v("y2"));
  } else if (name === "circle") round(v("r"), v("r"));
  else if (name === "ellipse") round(v("rx", v("ry")), v("ry", v("rx")));
  else if (name === "rect") {
    const [x, y, w, h] = [v("x"), v("y"), v("width"), v("height")];
    const rx = Math.min(v("rx", v("ry")), w / 2);
    const ry = Math.min(v("ry", v("rx")), h / 2);
    if (w > 0 && h > 0)
      drawPath(
        pen,
        rx > 0 && ry > 0
          ? `M${x + rx} ${y}h${w - 2 * rx}a${rx} ${ry} 0 0 1 ${rx} ${ry}v${h - 2 * ry}a${rx} ${ry} 0 0 1 ${-rx} ${ry}h${2 * rx - w}a${rx} ${ry} 0 0 1 ${-rx} ${-ry}v${2 * ry - h}a${rx} ${ry} 0 0 1 ${rx} ${-ry}z`
          : `M${x} ${y}h${w}v${h}h${-w}z`,
      );
  } else {
    const all = numbers(own.get("points"));
    for (let i = 0; i + 1 < all.length; i += 2)
      if (i) pen.line(all[i], all[i + 1]);
      else pen.from(all[0], all[1]);
    if (name === "polygon" && all.length > 3) pen.line(all[0], all[1]);
  }
  return pen.runs;
}
