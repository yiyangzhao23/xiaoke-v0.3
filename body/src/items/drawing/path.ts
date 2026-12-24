// Reads the d of an SVG path, "M10 80C40 10 65 10 95 80", and leads the pen along it.
import type { Point } from "./kinds.ts";
import type { Pen } from "./pen-way.ts";

const number = /[\s,]*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/iy;
// How many numbers belong to each command.
const takes: Record<string, number> = {
  ...{ m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 },
};
type Command = { letter: string; kind: string; v: number[] };
// The commands of a path one by one, as far as it is well formed. kind is the letter
// in small, which for the numbers means: from where the pen is.
function* commandsOf(d: string): Generator<Command> {
  let i = 0;
  const next = (pattern: RegExp) => {
    pattern.lastIndex = i;
    const found = pattern.exec(d);
    if (found) i = pattern.lastIndex;
    return found;
  };
  let letter = "";
  for (;;) {
    next(/[\s,]*/y);
    if (i >= d.length) return;
    const said = next(/[a-z]/iy)?.[0];
    if (said) letter = said;
    // More numbers go on as before; after a move they are lines.
    else if (letter === "m") letter = "l";
    else if (letter === "M") letter = "L";
    else if (/z/i.test(letter)) return;
    const kind = letter.toLowerCase();
    if (!(kind in takes)) return;
    const v: number[] = [];
    for (let k = 0; k < takes[kind]; k++) {
      // The two flags of an arc may be written without a space.
      const flag = kind === "a" && (k === 3 || k === 4);
      const found = next(flag ? /[\s,]*([01])/y : number);
      if (!found) return;
      v.push(Number(found[1]));
    }
    yield { letter, kind, v };
  }
}
// The numbers of a command as places on the drawing, wherever the pen is.
function placed({ letter, kind, v }: Command, x: number, y: number): number[] {
  if (letter !== kind) return v;
  if (kind === "h") return [v[0] + x];
  if (kind === "v") return [v[0] + y];
  if (kind === "a") return [...v.slice(0, 5), v[5] + x, v[6] + y];
  return v.map((n, k) => n + (k % 2 ? y : x));
}

// Draws a path as far as it is well formed.
export function drawPath(pen: Pen, d: string): void {
  let [x, y, startX, startY] = [0, 0, 0, 0];
  let [bendX, bendY, last] = [0, 0, ""]; // the last curve, for one that goes on
  let down = false;
  for (const command of commandsOf(d)) {
    const { kind } = command;
    const v = placed(command, x, y);
    if (kind === "m") {
      [x, y] = [startX, startY] = [v[0], v[1]];
      down = false;
      last = kind;
      continue;
    }
    if (!down) pen.from(x, y);
    down = kind !== "z";
    const from: Point = [x, y];
    const smooth = (kinds: string): Point =>
      kinds.includes(last) ? [2 * x - bendX, 2 * y - bendY] : [x, y];
    if (kind === "c" || kind === "s") {
      const all = kind === "c" ? v : [...smooth("cs"), ...v];
      pen.curve([...from, ...all]);
      [bendX, bendY, x, y] = all.slice(2);
    } else if (kind === "q" || kind === "t") {
      const [bx, by, ex, ey] = kind === "q" ? v : [...smooth("qt"), ...v];
      const third = (a: number, b: number) => a + ((b - a) * 2) / 3;
      const first = [third(x, bx), third(y, by)];
      pen.curve([...from, ...first, third(ex, bx), third(ey, by), ex, ey]);
      [bendX, bendY, x, y] = [bx, by, ex, ey];
    } else {
      if (kind === "z") [x, y] = [startX, startY];
      else if (kind === "h") x = v[0];
      else if (kind === "v") y = v[0];
      else [x, y] = v.slice(-2);
      if (kind === "a") arcTo(pen, from, v);
      else pen.line(x, y);
    }
    last = kind;
  }
}

// An arc as SVG says it: from a point to a point, and which of the four.
function arcTo(
  pen: Pen,
  [x1, y1]: Point,
  [rx0, ry0, tilt, big, sweep, x2, y2]: number[],
): void {
  let [rx, ry] = [Math.abs(rx0), Math.abs(ry0)];
  if (!rx || !ry) return pen.line(x2, y2);
  const f = (tilt * Math.PI) / 180;
  const [cos, sin] = [Math.cos(f), Math.sin(f)];
  const [dx, dy] = [(x1 - x2) / 2, (y1 - y2) / 2];
  const [x, y] = [cos * dx + sin * dy, cos * dy - sin * dx];
  const small = Math.sqrt((x / rx) ** 2 + (y / ry) ** 2);
  if (!small) return;
  if (small > 1) [rx, ry] = [rx * small, ry * small];
  const below = (rx * y) ** 2 + (ry * x) ** 2;
  const k =
    (big === sweep ? -1 : 1) *
    Math.sqrt(Math.max(0, ((rx * ry) ** 2 - below) / below));
  const [cx, cy] = [(k * rx * y) / ry, (-k * ry * x) / rx];
  const a = Math.atan2((y - cy) / ry, (x - cx) / rx);
  let b = Math.atan2((-y - cy) / ry, (-x - cx) / rx);
  if (sweep && b < a) b += 2 * Math.PI;
  if (!sweep && b > a) b -= 2 * Math.PI;
  const at: Point = [
    cos * cx - sin * cy + (x1 + x2) / 2,
    sin * cx + cos * cy + (y1 + y2) / 2,
  ];
  pen.arc(at, rx, ry, f, a, b);
}
