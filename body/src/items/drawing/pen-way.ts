// The way of a pen on the page: lines, curves and arcs become points in metres, near
// enough that nobody can tell them from the curve. What the letters of a path mean is
// in path.ts.
import { clamp } from "../../maths/index.ts";
import type { Point, Turn } from "./kinds.ts";
import { growth, put } from "./turn.ts";

const fine = 0.0001; // metres that a line may be beside its curve
const most = 20000; // points of one shape

export type Pen = {
  runs: Point[][]; // the way, begun anew wherever the pen is lifted
  from(x: number, y: number): void; // begins there
  line(x: number, y: number): void;
  // From the first of four points to the last, by the two between, as x and y.
  curve(p: number[]): void;
  // Part of an ellipse about `at`, that is turned by `tilt`, from angle a to b.
  arc(
    at: Point,
    rx: number,
    ry: number,
    tilt: number,
    a: number,
    b: number,
  ): void;
};

// Where a pen goes, laid out on the page. A curve becomes as many short lines
// as nobody can tell from it there.
export function penOn(m: Turn): Pen {
  const runs: Point[][] = [];
  let run: Point[] | undefined;
  let count = 0;
  const wide = growth(m);
  const line = (x: number, y: number) => {
    if (++count > most) return;
    run?.push(put(m, x, y));
  };
  return {
    runs,
    from(x: number, y: number) {
      if (++count > most) return;
      runs.push((run = [put(m, x, y)]));
    },
    line,
    curve(p) {
      const [ax, ay, bx, by, cx, cy, dx, dy] = p;
      const bend = Math.max(
        Math.hypot(ax - 2 * bx + cx, ay - 2 * by + cy),
        Math.hypot(bx - 2 * cx + dx, by - 2 * cy + dy),
      );
      const n = clamp(
        Math.ceil(Math.sqrt((0.75 * bend * wide) / fine)),
        1,
        200,
      );
      for (let i = 1; i <= n; i++) {
        const t = i / n;
        const s = 1 - t;
        const [k0, k1, k2, k3] = [
          s * s * s,
          3 * s * s * t,
          3 * s * t * t,
          t * t * t,
        ];
        line(
          k0 * ax + k1 * bx + k2 * cx + k3 * dx,
          k0 * ay + k1 * by + k2 * cy + k3 * dy,
        );
      }
    },
    arc(at, rx, ry, tilt, a, b) {
      const r = Math.max(rx, ry) * wide;
      const step = 2 * Math.acos(1 - Math.min(1, fine / Math.max(r, 1e-9)));
      const n = clamp(Math.ceil(Math.abs(b - a) / step), 2, 400);
      const [cos, sin] = [Math.cos(tilt), Math.sin(tilt)];
      for (let i = 1; i <= n; i++) {
        const t = a + ((b - a) * i) / n;
        const [x, y] = [rx * Math.cos(t), ry * Math.sin(t)];
        line(at[0] + x * cos - y * sin, at[1] + x * sin + y * cos);
      }
    },
  };
}
