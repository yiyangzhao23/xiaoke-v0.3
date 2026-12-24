// The names of colours: of one colour, and of all that is on a thing.
import { largestFirst, sumOf, type Piece } from "./piece.ts";

/**
 * The name people give a colour; r, g and b from 0 to 1, as on a screen.
 * Brightness, strength and hue are those of OKLab, where equal steps look equal.
 */
export function colourName(r: number, g: number, b: number): string {
  const [R, G, B] = [r, g, b].map((x) =>
    x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4,
  );
  const l = Math.cbrt(0.4122 * R + 0.5363 * G + 0.0515 * B);
  const m = Math.cbrt(0.2119 * R + 0.6807 * G + 0.1074 * B);
  const s = Math.cbrt(0.0883 * R + 0.2817 * G + 0.63 * B);
  const light = 0.2105 * l + 0.7936 * m - 0.0041 * s;
  const x = 1.978 * l - 2.4286 * m + 0.4506 * s;
  const y = 0.026 * l + 0.7828 * m - 0.8087 * s;
  const strong = Math.hypot(x, y);
  const hue = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  if (light < 0.27) return "黑";
  if (strong < 0.035) return light < 0.45 ? "深灰" : light < 0.86 ? "灰" : "白";
  if (hue < 38 || hue >= 345)
    return light > 0.72 ? "粉" : light < 0.45 ? "深红" : "红";
  if (hue < 95 && light < 0.62 && strong < 0.13) return "棕";
  if (hue < 75) return strong < 0.09 ? "米" : "橙";
  if (hue < 108) return strong < 0.07 ? "米" : "黄";
  if (hue < 128) return "黄绿";
  if (hue < 172) return "绿";
  if (hue < 220) return "青";
  if (hue < 285) return light < 0.4 ? "深蓝" : "蓝";
  if (hue < 325) return "紫";
  return "粉";
}

/** Colours that cover at least a fifth of it; three at most. */
export function coloursOf(pieces: Piece[]): string[] {
  const sum = sumOf(pieces.map((p) => p.colours));
  // A colour and its dark shade are one, called after the larger.
  for (const c of ["红", "蓝", "灰"]) {
    const [a, b] = [sum[c] ?? 0, sum["深" + c] ?? 0];
    if (!a || !b) continue;
    delete sum[a < b ? c : "深" + c];
    sum[a < b ? "深" + c : c] = a + b;
  }
  const whole = Object.values(sum).reduce((a, b) => a + b, 0);
  return largestFirst(sum)
    .filter(([, v]) => v >= whole / 5)
    .slice(0, 3)
    .map(([c]) => c);
}

/**
 * Whether two things with these colours are of one kind: white flowers and black
 * ones are two. The strongest colour of one has to be among the colours of the
 * other, not the same: it is often a near tie.
 */
export const alike = (a: string[], b: string[]): boolean =>
  (!a.length && !b.length) || a.includes(b[0]) || b.includes(a[0]);

/** The thing with its colours before it, two at most. */
export const coloured = (thing: string, colours: string[]): string => {
  const c = colours.slice(0, 2);
  if (!c.length || c.some((x) => thing.includes(x))) return thing;
  if (c.length > 1) return `${c.join("和")}的${thing}`;
  return c[0].length > 1 ? `${c[0]}色${thing}` : c[0] + thing;
};
