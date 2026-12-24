// The words for her page: what she has on her and what her face can do, from the
// map of the figure (map.ts). How she stands is told elsewhere, in
// rehearsal/stance.
import { coloured } from "./colours.ts";
import { describeFaces } from "./faces.ts";
import type { FigureMap, Thing } from "./map.ts";
import { regionOf, wornOn, type Region } from "./regions.ts";

const labels: [string, Region[]][] = [
  ["头上", ["head"]],
  ["上身", ["neck", "chest"]],
  ["腰下", ["hips"]],
  ["手上", ["arm", "hand"]],
  ["腿脚", ["leg", "foot"]],
];
const sides = { left: "左边", right: "右边", middle: "" };
const limbSides = { left: "左", right: "右", middle: "两" };
// How far behind its bone a thing hangs to be "at her back", in metres.
const behind = -0.15;

/**
 * Tells her what she has, and first that she stands: asked for her feet, a
 * model that is not told so thinks it is sitting. Of her own body it says what
 * nobody could guess: her hair, her eyes, and limbs of another colour.
 */
export function describeFigure({ things, ...face }: FigureMap): string {
  const own = things.filter((t) => t.part && t.on === "head");
  const lines = [
    "你站着，从头到脚都有",
    ...own
      .filter((t) => t.colours.length)
      .map((t) => `${t.thing}：${t.colours.slice(0, 2).join("、")}`),
  ];
  const told = paired(
    things.filter((t) => !own.includes(t) && shows(t, things)),
  );
  for (const [label, regions] of labels) {
    const here = told.filter((t) => regions.includes(placeOf(t)));
    if (here.length) lines.push(`${label}：${bySide(here)}`);
  }
  return `${lines.join("；")}。${describeFaces(face)}`;
}

const placeOf = (t: Thing) => (t.part ? regionOf(t.on) : wornOn(t.on));

// What is worn is told. A limb is told if it has its own colour and nothing is
// worn over it.
const shows = (t: Thing, all: Thing[]) =>
  !t.part ||
  (t.colours.length > 0 &&
    !all.some(
      (o) => !o.part && o.side === t.side && wornOn(o.on) === regionOf(t.on),
    ));

// The same on both sides is said once.
function paired(things: Thing[]): Thing[] {
  const told: Thing[] = [];
  for (const t of things) {
    const twin = told.find(
      (o) =>
        o.thing === t.thing &&
        o.side !== t.side &&
        o.side !== "middle" &&
        o.count === t.count &&
        o.colours.join() === t.colours.join() &&
        regionOf(o.on) === regionOf(t.on),
    );
    if (twin) Object.assign(twin, { side: "middle", count: 2 * t.count });
    else told.push({ ...t });
  }
  return told;
}

// What is at the same side is told together.
function bySide(things: Thing[]): string {
  const said = new Map<string, string[]>();
  for (const t of things) {
    const where = t.part ? "" : t.at[2] < behind ? "背后" : sides[t.side];
    said.set(where, [...(said.get(where) ?? []), nameOf(t)]);
  }
  return [...said].map(([where, all]) => where + all.join("、")).join("，");
}
const nameOf = (t: Thing) =>
  t.part
    ? `${limbSides[t.side]}${t.thing}${t.colours[0]}色`
    : many(t) + coloured(t.thing, t.colours);
function many({ count, sure, unit }: Thing): string {
  if (!unit || (count === 1 && !sure)) return "";
  return (sure ? ("零一两三四五六七八九十"[count] ?? count) : "几") + unit;
}
