// How much of a drawing is on the page while she draws it.
import type { Point, Stroke } from "./kinds.ts";

// How far a stroke is there when so much of the whole drawing is: its points
// up to there, none if it has not begun.
export function reached(
  { points, begins, long }: Stroke,
  much: number,
): Point[] {
  let left = much - begins;
  if (left >= long) return points;
  if (left <= 0) return [];
  const some = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [[ax, ay], [bx, by]] = [points[i - 1], points[i]];
    const part = Math.hypot(bx - ax, by - ay);
    if (part >= left) {
      const t = part ? left / part : 1;
      some.push([ax + (bx - ax) * t, ay + (by - ay) * t]);
      break;
    }
    some.push(points[i]);
    left -= part;
  }
  return some;
}
