// Puts a drawing on a page, by its strokes alone: nothing that a model wrote is
// ever loaded or run. What the strokes are is worked out in items.
import { reached, type Drawing, type Shape } from "../../items/index.ts";

type Pen = CanvasRenderingContext2D;
type Words = NonNullable<Shape["words"]>;

const paper = "#fffdf6";
const letters = "PingFang SC, Microsoft YaHei, Noto Sans CJK SC, sans-serif";

/**
 * Draws the first `much` metres of its lines on an empty page, with so many dots
 * to a metre.
 */
export function drawInk(
  pen: Pen,
  { strokes, shapes }: Drawing,
  much: number,
  fine: number,
): void {
  const { canvas } = pen;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.globalAlpha = 1;
  pen.fillStyle = paper;
  pen.fillRect(0, 0, canvas.width, canvas.height);
  // From here on in metres from its middle, y up.
  pen.setTransform(fine, 0, 0, -fine, canvas.width / 2, canvas.height / 2);
  for (let i = 0; i < strokes.length; ) {
    const own = strokes[i].shape;
    const shape = shapes[own];
    const first = strokes[i].begins;
    if (much <= first && strokes[i].long) return; // nor what follows
    let last = 0;
    const lines = new Path2D();
    for (; strokes[i]?.shape === own; i++) {
      last = strokes[i].begins + strokes[i].long;
      reached(strokes[i], much).forEach(([x, y], k) =>
        k ? lines.lineTo(x, y) : lines.moveTo(x, y),
      );
    }
    // A colour that is none leaves the one that was there before.
    pen.fillStyle = pen.strokeStyle = paper;
    if (shape.fill) pen.fillStyle = shape.fill;
    const line = shape.ink ?? shape.fill;
    if (line) pen.strokeStyle = line;
    pen.lineCap = shape.ends;
    pen.lineJoin = shape.corners;
    pen.setLineDash(shape.dash);
    if (shape.words) {
      const part = last > first ? (much - first) / (last - first) : 1;
      write(pen, { shape, words: shape.words }, part);
      continue;
    }
    const through = much >= last;
    if (shape.fill && through) {
      pen.globalAlpha = shape.shows.fill;
      pen.fill(lines, shape.holes ? "evenodd" : "nonzero");
    }
    // Of a shape that has no line of its own the outline is thin, and seen
    // only until it is filled.
    if (!shape.ink && through) continue;
    pen.globalAlpha = shape.ink ? shape.shows.ink : shape.shows.fill;
    const broad = shape.ink ? shape.wide : 0.0015;
    pen.lineWidth = broad;
    if (broad > 0) pen.stroke(lines);
  }
}

// The words of a shape, letter by letter; much is 1 when all are there.
function write(
  pen: Pen,
  { shape, words }: { shape: Shape; words: Words },
  much: number,
) {
  const { text, to, from, bold, slanted } = words;
  pen.save();
  pen.transform(...to);
  // Letters of a height of 1 are too small for some browsers.
  pen.scale(0.01, 0.01);
  pen.font = `${slanted ? "italic " : ""}${bold ? "bold " : ""}100px ${letters}`;
  const all = [...text];
  const some = all.slice(0, Math.ceil(much * all.length)).join("");
  const x =
    -pen.measureText(text).width * { start: 0, middle: 0.5, end: 1 }[from];
  if (shape.fill) {
    pen.globalAlpha = shape.shows.fill;
    pen.fillText(some, x, 0);
  }
  if (shape.ink && shape.wide) {
    pen.globalAlpha = shape.shows.ink;
    pen.lineWidth = (100 * shape.wide) / Math.hypot(to[0], to[1]);
    pen.strokeText(some, x, 0);
  }
  pen.restore();
}
