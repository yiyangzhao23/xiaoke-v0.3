// A drawing that a model wrote as SVG, taken apart into strokes on a page: the
// ways a pen goes, in their order, as points with their lengths. The hand that
// draws and the ink on the page both go by these, so that the one is where the
// other is. Only lines, shapes and words are kept; nothing in it can run. What is
// still being written is taken as far as it is whole.
import {
  inside,
  lookOf,
  read,
  said,
  type Around,
  type Said,
} from "./attributes.ts";
import type { Drawing, Point, Shape, Stroke, Turn } from "./kinds.ts";
import { letters } from "./letters.ts";
import { outline, outlined } from "./outline.ts";
import { numbers } from "./turn.ts";

const free = 0.05; // of the page, on each side
const most = { letters: 60000, shapes: 200 };

// All that is in `svg`, on a page so many metres wide and high.
export function drawingOf(svg: string, size: Point): Drawing {
  const drawing: Drawing = { strokes: [], shapes: [], long: 0 };
  const full = () => drawing.shapes.length >= most.shapes;
  let box = [0, 0, 100, 100];
  let around: Around = { look: new Map(), turn: onPage(box, size), shows: 1 };
  const groups: Around[] = [];
  let skips = ""; // in something that is only used elsewhere
  let deep = 0;
  // The words that are being read, from there in the text.
  let words: { own: Said; around: Around; from: number } | undefined;

  const text = svg.slice(0, most.letters).replace(/<!--[^]*?(-->|$)/g, "");
  for (const { name, ends, closed, rest, from, to } of tagsOf(text)) {
    if (skips) {
      if (name === skips && !closed) deep += ends ? -1 : 1;
      if (!deep) skips = "";
    } else if (words) {
      if (!ends || name !== "text") continue;
      const plain = text.slice(words.from, from).replace(/<[^>]*>/g, "");
      const line = read(plain).replace(/\s+/g, " ").trim().slice(0, 200);
      if (line) {
        const { runs, shape } = letters(line, words.own, words.around);
        add(drawing, runs, shape);
      }
      words = undefined;
    } else if (name === "g" || name === "svg" || name === "a") {
      if (ends) around = groups.pop() ?? around;
      else if (!closed) {
        groups.push(around);
        const own = said(rest);
        const seen = numbers(own.get("viewBox"));
        if (name === "svg" && seen[2] > 0 && seen[3] > 0) {
          box = seen;
          around = { ...around, turn: onPage(box, size) };
        }
        around = inside(around, own);
      }
    } else if (ends || full()) continue;
    else if (outlined.includes(name)) {
      const own = said(rest);
      const its = inside(around, own);
      add(drawing, outline(name, own, its.turn, box), lookOf(its));
    } else if (name === "text" && !closed) {
      const own = said(rest);
      words = { own, around: inside(around, own), from: to };
    } else if (!closed) [skips, deep] = [name, 1];
  }
  return drawing;
}

type Tag = {
  name: string;
  ends: boolean; // </g>
  closed: boolean; // <g/>
  rest: string; // what stands after its name
  from: number; // where it begins in the text
  to: number;
};
function* tagsOf(text: string): Generator<Tag> {
  const tag = /<(\/?)([a-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^"'<>])*)>/gi;
  for (const { 0: all, 1: ends, 2: name, 3: rest, index } of text.matchAll(tag))
    yield {
      name: name.toLowerCase(),
      ends: ends !== "",
      closed: /\/\s*$/.test(rest),
      rest,
      from: index,
      to: index + all.length,
    };
}

// The whole box is seen, as large as the page has room for.
function onPage([x, y, w, h]: number[], [wide, high]: Point): Turn {
  const k = (1 - 2 * free) * Math.min(wide / w, high / h);
  return [k, 0, 0, -k, -k * (x + w / 2), k * (y + h / 2)];
}

// Puts a shape on top of what is there. What cannot be seen or has no end is not
// drawn at all.
function add(drawing: Drawing, runs: Point[][], shape: Shape) {
  if (!runs.length || !(shape.ink || shape.fill)) return;
  if (!runs.flat(2).every(Number.isFinite)) return;
  for (const points of runs) {
    const long = lengthOf(points);
    const { strokes, shapes } = drawing;
    strokes.push({ points, long, begins: drawing.long, shape: shapes.length });
    drawing.long += long;
  }
  drawing.shapes.push(shape);
}
function lengthOf(points: Stroke["points"]): number {
  let long = 0;
  for (let i = 1; i < points.length; i++)
    long += Math.hypot(
      points[i][0] - points[i - 1][0],
      points[i][1] - points[i - 1][1],
    );
  return long;
}
