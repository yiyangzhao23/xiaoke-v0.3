// What stands on the floor and carries: points, seen from above. How near they come
// to carrying at a place, and how they share a load.
/** A place on the floor: x and z. */
export type Flat = readonly [number, number];

const cross = (o: Flat, a: Flat, b: Flat) =>
  (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

// The outline of the points, the way round that has the inside to the left.
function outline(points: Flat[]): Flat[] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (all: Flat[]) => {
    const line: Flat[] = [];
    for (const p of all) {
      while (
        line.length > 1 &&
        cross(line[line.length - 2], line[line.length - 1], p) <= 1e-9
      )
        line.pop();
      line.push(p);
    }
    line.pop();
    return line;
  };
  const line = [...half(sorted), ...half(sorted.reverse())];
  return line.length ? line : points.slice(0, 1);
}

// The place inside the outline of the points that is nearest to p.
export function nearestOn(points: Flat[], p: Flat): Flat {
  const line = outline(points);
  let best: Flat | undefined;
  let least = Infinity;
  line.forEach((a, i) => {
    const b = line[(i + 1) % line.length];
    if (line.length > 2 && cross(a, b, p) >= 0) return; // on the inner side
    const [x, y] = [b[0] - a[0], b[1] - a[1]];
    const long = x * x + y * y;
    const t = long ? ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / long : 0;
    const k = Math.min(1, Math.max(0, t));
    const at: Flat = [a[0] + x * k, a[1] + y * k];
    const far = Math.hypot(p[0] - at[0], p[1] - at[1]);
    if (far < least) [least, best] = [far, at];
  });
  return best ?? p;
}

// How points that can only push share a load that acts at p: together they hold
// it exactly there, or as near as they reach, and as evenly as they can. Much
// is how much a point may take of it.
//
// The most even way is a slope: each point takes its much times the height of a
// plane above it, and nothing where the plane is below the floor. So only the
// plane is looked for, and a point that let go may take its part again.
export function shared(points: Flat[], much: number[], p: Flat): number[] {
  if (!points.length) return [];
  const [x, y] = nearestOn(points, p);
  const all = much.reduce((a, b) => a + b, 0);
  const far = Math.sqrt(
    points.reduce(
      (s, [a, b], i) => s + much[i] * ((a - x) ** 2 + (b - y) ** 2),
      1e-12,
    ) / all,
  );
  const from = points.map(([a, b]) => [1, (a - x) / far, (b - y) / far]);
  const stiff = 1e-7 * all; // keeps the plane from standing on its edge
  // What it costs: least where the shares add up to one and hold at p.
  const over = (plane: number[], i: number) =>
    Math.max(0, dot(plane, from[i])) * much[i];
  const cost = (plane: number[]) =>
    from.reduce((s, r, i) => s + (over(plane, i) * dot(plane, r)) / 2, 0) +
    (stiff * dot(plane, plane)) / 2 -
    plane[0];
  let plane = [1 / all, 0, 0];
  let now = cost(plane);
  for (let round = 0; round < 40; round++) {
    const lacks = plane.map((v, c) => (c ? 0 : 1) - stiff * v);
    const m = [stiff, 0, 0, stiff, 0, stiff]; // 00 01 02 11 12 22
    from.forEach((r, i) => {
      const s = over(plane, i);
      if (!s) return;
      for (let c = 0; c < 3; c++) lacks[c] -= s * r[c];
      m[0] += much[i];
      m[1] += much[i] * r[1];
      m[2] += much[i] * r[2];
      m[3] += much[i] * r[1] * r[1];
      m[4] += much[i] * r[1] * r[2];
      m[5] += much[i] * r[2] * r[2];
    });
    if (Math.hypot(...lacks) < 1e-9) break;
    const by = solved(m, lacks);
    let step = 1;
    let next = plane;
    let then = now;
    do {
      next = plane.map((v, c) => v + step * by[c]);
      then = cost(next);
      step /= 2;
    } while (then > now && step > 1e-6);
    if (then > now) break;
    [plane, now] = [next, then];
  }
  const share = points.map((_, i) => over(plane, i));
  const sum = share.reduce((a, b) => a + b, 0);
  return share.map((s) => s / sum);
}

const dot = (a: number[], b: number[]) =>
  a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

// The answer of three equations; the numbers are the same across the diagonal.
function solved([a, b, c, d, e, f]: number[], v: number[]): number[] {
  const [A, B, C] = [d * f - e * e, c * e - b * f, b * e - c * d];
  const [D, E, F] = [a * f - c * c, b * c - a * e, a * d - b * b];
  const det = a * A + b * B + c * C;
  return [
    dot([A, B, C], v) / det,
    dot([B, D, E], v) / det,
    dot([C, E, F], v) / det,
  ];
}
