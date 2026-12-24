// Moving, turning and scaling, as SVG writes it, and the numbers in its attributes.
import type { Point, Turn } from "./kinds.ts";

export const unmoved: Turn = [1, 0, 0, 1, 0, 0];

// First n, then m.
export const then = (m: Turn, n: Turn): Turn => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
// Where a point comes to.
export const put = (m: Turn, x: number, y: number): Point => [
  m[0] * x + m[2] * y + m[4],
  m[1] * x + m[3] * y + m[5],
];
// How much longer things become by it.
export const growth = (m: Turn): number =>
  Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2]));

// All the numbers in a text.
export const numbers = (s = ""): number[] =>
  (s.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).map(Number);

// What transform="…" says.
export function turnOf(s = ""): Turn {
  let m = unmoved;
  for (const [, name, inside] of s.matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const [a = 0, b, c = 0, d = 0, e = 0, f = 0] = numbers(inside);
    const r = (a * Math.PI) / 180;
    const [cos, sin] = [Math.cos(r), Math.sin(r)];
    if (name === "matrix") m = then(m, [a, b ?? 0, c, d, e, f]);
    else if (name === "translate") m = then(m, [1, 0, 0, 1, a, b ?? 0]);
    else if (name === "scale") m = then(m, [a, 0, 0, b ?? a, 0, 0]);
    else if (name === "skewX") m = then(m, [1, 0, Math.tan(r), 1, 0, 0]);
    else if (name === "skewY") m = then(m, [1, Math.tan(r), 0, 1, 0, 0]);
    else if (name === "rotate") {
      const [x, y] = [b ?? 0, c];
      m = then(m, [1, 0, 0, 1, x, y]);
      m = then(m, [cos, sin, -sin, cos, 0, 0]);
      m = then(m, [1, 0, 0, 1, -x, -y]);
    }
  }
  return m;
}
