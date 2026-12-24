// The point of her pen on the page: along the strokes of a drawing in their order,
// lifted from the end of one to the beginning of the next. More strokes may come
// while she draws.
import { clamp, mix } from "../maths/index.ts";
import {
  drawingOf,
  reached,
  type Drawing,
  type Point,
} from "./drawing/index.ts";

const pace = 0.35; // metres a second
const between = { pace: 1, touch: 0.05, most: 3 }; // seconds, all of them together
const least = 2.5;
const longest = 8;

export type Pen = {
  // The drawing as far as it is written; what was there stays.
  grows(svg: string): void;
  // Goes on for dt seconds. With more, the rest is still being written.
  step(dt: number, more: boolean): void;
  // Where the point is: on the page, and how high above it.
  at(): [number, number, number];
  long(): number; // metres of the lines that are drawn
  through(): boolean; // nothing is left to draw
  waits(): number; // for how many seconds that has been so
  lasts(): number; // seconds for all of it
};

// A pen for a page of that size, with nothing to draw yet.
export function createPen(size: Point): Pen {
  let drawing: Drawing = drawingOf("", size);
  let of = 0; // the stroke she is at
  let along = 0; // metres of it
  let way = 0; // how much of the way to it is done, 0 to 1
  let from: Point = [0, 0];
  let waits = 0; // for how many seconds there has been nothing to draw
  const stroke = () => drawing.strokes[of];
  // How long the ways between the strokes take, and one of them.
  const lift = (a: Point, b: Point) =>
    between.touch + Math.hypot(b[0] - a[0], b[1] - a[1]) / between.pace;
  const lifts = () =>
    drawing.strokes.reduce(
      (sum, { points }, i, all) =>
        sum + (i ? lift(all[i - 1].points.at(-1)!, points[0]) : 0),
      0,
    );
  const seconds = () => clamp(drawing.long / pace, least, longest);

  return {
    grows(svg) {
      const first = !drawing.strokes.length;
      drawing = drawingOf(svg, size);
      if (first && stroke()) from = stroke().points[0];
    },
    step(dt, more) {
      const quick = Math.max(1, lifts() / between.most);
      const goes = drawing.long / seconds();
      for (let left = dt; left > 1e-6; ) {
        const s = stroke();
        if (!s) return void (waits += left);
        waits = 0;
        if (way < 1) {
          const long = lift(from, s.points[0]) / quick;
          const part = Math.min(left, (1 - way) * long);
          way += part / long;
          left -= part;
          if (way < 1 - 1e-6) return;
          way = 1;
        }
        const speed = Math.max(goes, more ? 0.8 * pace : 0.02);
        const part = Math.min(left, (s.long - along) / speed);
        along += part * speed;
        left -= part;
        if (along < s.long - 1e-6) return;
        from = s.points.at(-1)!;
        [of, along, way] = [of + 1, 0, 0];
      }
    },
    at() {
      const s = stroke();
      if (!s) return [...from, 0.012 + 0.03 * clamp(waits / 0.4, 0, 1)];
      const [x, y] = s.points[0];
      if (way < 1) {
        const far = Math.hypot(x - from[0], y - from[1]);
        const high = Math.min(0.02, 0.004 + 0.1 * far);
        return [
          mix(from[0], x, way),
          mix(from[1], y, way),
          high * Math.sin(Math.PI * way),
        ];
      }
      const [px, py] = reached(s, s.begins + along).at(-1) ?? s.points[0];
      return [px, py, 0];
    },
    long: () => (stroke() ? stroke().begins + along : drawing.long),
    through: () => !stroke(),
    waits: () => waits,
    lasts: () =>
      drawing.long ? seconds() + Math.min(between.most, lifts()) : 0,
  };
}
