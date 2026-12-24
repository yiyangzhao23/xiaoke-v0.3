// What stands inside a tag, what a group hands on to the shapes in it, and how a
// shape looks by all that.
import { clamp } from "../../maths/index.ts";
import type { Shape, Turn } from "./kinds.ts";
import { growth, numbers, then, turnOf } from "./turn.ts";

export const plain = "#2b2836"; // ink

// The attributes of a tag, by name; a style counts as attributes.
export type Said = Map<string, string>;
const entity: Record<string, string> = {
  ...{ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " },
};
// Text without its marks: &lt; is <.
export const read = (s: string): string =>
  s.replace(
    /&(?:#(\d{1,6})|#x([\da-f]{1,5})|(\w+));/gi,
    (all, ten, hex, name) =>
      name
        ? (entity[name] ?? all)
        : String.fromCodePoint(
            ten ? Math.min(+ten, 0x10ffff) : parseInt(hex, 16),
          ),
  );
export function said(inside: string): Said {
  const own: Said = new Map();
  const all = inside.matchAll(
    /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g,
  );
  for (const [, name, a, b, c] of all) {
    const value = read(a ?? b ?? c).trim();
    if (name !== "style") own.set(name, value);
    else
      for (const rule of value.split(";")) {
        const [key, v] = rule.split(":");
        if (v) own.set(key.trim(), v.trim());
      }
  }
  return own;
}

// What a group hands on.
const handed =
  /^(fill|stroke|color|(fill|stroke)-opacity|fill-rule|stroke-(width|linecap|linejoin|dasharray)|font-(size|weight|style)|text-anchor|dominant-baseline)$/;
// What holds inside a group: its look, where it is, and how much of it shows.
export type Around = { look: Said; turn: Turn; shows: number };
export const inside = (around: Around, own: Said): Around => {
  const look = new Map(around.look);
  for (const [name, value] of own)
    if (handed.test(name) && value !== "inherit") look.set(name, value);
  const shows = around.shows * share(own.get("opacity"));
  return { look, shows, turn: then(around.turn, turnOf(own.get("transform"))) };
};
const share = (s = "1") => {
  const v = parseFloat(s);
  return Number.isNaN(v) ? 1 : clamp(s.endsWith("%") ? v / 100 : v, 0, 1);
};
const colour = (s?: string) =>
  /^currentcolor$/i.test(s ?? "")
    ? plain
    : s && /^[#\w(),.%\s/-]+$/.test(s) && !/^none|^transp|url|var/i.test(s)
      ? s
      : undefined;
// One of these words, or nothing.
export const among = <T extends string>(
  s: string | undefined,
  all: readonly T[],
): T | undefined => all.find((v) => v === s);

// How the lines and the inside of a shape look. SVG has black, filled shapes; hers
// are lines of ink.
export const lookOf = ({ look, turn, shows }: Around): Shape => {
  const scale = growth(turn);
  const width = parseFloat(look.get("stroke-width") ?? "3");
  const dash = numbers(look.get("stroke-dasharray")).map((v) => v * scale);
  const at = (name: string) => shows * share(look.get(name));
  return {
    ink: look.has("stroke") ? colour(look.get("stroke")) : plain,
    wide: (Number.isNaN(width) ? 3 : width) * scale,
    dash: dash.some((v) => v > 0) ? dash : [],
    ends: among(look.get("stroke-linecap"), ["butt", "square"]) ?? "round",
    corners: among(look.get("stroke-linejoin"), ["miter", "bevel"]) ?? "round",
    fill: colour(look.get("fill")),
    holes: look.get("fill-rule") === "evenodd",
    shows: { ink: at("stroke-opacity"), fill: at("fill-opacity") },
  };
};
