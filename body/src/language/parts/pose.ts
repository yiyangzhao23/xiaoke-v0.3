// Reads how she holds her head or her body, and how it moves: words, numbers, or
// both. Whichever of the two it is, the numbers are not limited yet (body.ts).
import { isObject } from "../../json/index.ts";
import type { Go, Pose, Rests, Side } from "../../score/index.ts";
import {
  look,
  moveOf,
  parts,
  sideways,
  type Found,
  type Note,
  type PoseWord,
  type Table,
} from "../book/index.ts";
import { number, plain, present } from "../text/index.ts";
import { addTo } from "./go.ts";

// "tilt left 0.5, nod x3", ["hip left", "lean"], [turn, up, tilt] in degrees, or
// {"lean":10,"move":"sway"}. `base` is how it is now, for "now". What takes her
// somewhere is added to `go`, if there is one.
export function readPose(
  value: unknown,
  index: Table<PoseWord>,
  where: "head" | "body",
  note: Note,
  base?: Pose,
  go?: Go,
): Pose | undefined {
  if (value === null || value === undefined) return undefined;
  const pose: Pose = { set: {}, moves: [] };
  const say = (text: string) => {
    if (present.test(text)) Object.assign(pose.set, base?.set);
    for (const w of look(
      text.replace(present, " "),
      index,
      where,
      note,
      "turn",
    )) {
      // Words are written for her left; the right is the mirror image.
      const mirror = w.side === "right" ? -1 : 1;
      if (go && w.entry.go) addTo(go, w.entry.go, w, mirror);
      else putWord(pose, w, where, mirror);
    }
  };
  if (typeof value === "string") say(value);
  else if (Array.isArray(value) && value.some((v) => typeof v === "string"))
    say(value.join(", "));
  else if (Array.isArray(value) && value.length === 3)
    put(pose, { turn: value[0], up: value[1], tilt: value[2] });
  else if (isObject(value)) {
    const word = value.do ?? value.name ?? value.word;
    if (typeof word === "string") say(word);
    // {"turn":"left 90"}, {"step":"back"}
    for (const [name, v] of Object.entries(value))
      if (typeof v === "string" && number(v) === undefined)
        if (index.has(plain(name)) && name !== "move") say(`${name} ${v}`);
    put(pose, value);
    if (typeof value.on === "string") pose.rests = restsOn(value.on);
    if (isObject(value.move)) pose.moves.push(moveOf(value.move, where));
    else if (typeof value.move === "string") say(value.move);
  }
  return pose;
}

// Adds numbers by name to how it is held, each so many times.
function put(pose: Pose, entry: Record<string, unknown>, k = 1) {
  for (const [name, v] of Object.entries(entry)) {
    const n = number(v);
    if (n !== undefined && (parts.includes(name) || name === "headUp"))
      pose.set[name] = (pose.set[name] ?? 0) + n * k;
  }
}
function putWord(
  pose: Pose,
  { entry, amount, times, side }: Found<PoseWord>,
  where: "head" | "body",
  mirror: number,
) {
  put(pose, flipped(entry, mirror), amount);
  if (entry.on) pose.rests = restsOn(entry.on, side);
  if (entry.move)
    pose.moves.push(moveOf(flipped(entry.move, mirror), where, amount, times));
  // Nobody has said to which side, so it may as well be the other one.
  if (!side && Object.keys(entry).some((n) => sideways.has(n)))
    pose.set.anySide = 1;
}
const flipped = (entry: Record<string, unknown>, mirror: number) =>
  Object.fromEntries(
    Object.entries(entry).map(([name, v]) => {
      const n = sideways.has(name) ? number(v) : undefined;
      return [name, n === undefined ? v : n * mirror];
    }),
  );

// "knees", "left knee", "seat", "feet", "back", "front" or "left side": what of her is
// on the floor.
function restsOn(what: string, side?: Side): Rests {
  const one =
    side ??
    (/left/.test(what)
      ? "left"
      : /right|\bknee\b/.test(what)
        ? "right"
        : undefined);
  if (/back|front|side/.test(what)) {
    const lies = /front/.test(what)
      ? "front"
      : (one ?? (/side/.test(what) ? "left" : "back"));
    return { left: "knee", right: "knee", seat: lies !== "front", lies };
  }
  const seat = /seat/.test(what);
  const leg = (s: Side) =>
    seat || (/knee/.test(what) && (!one || one === s)) ? "knee" : "foot";
  return { left: leg("left"), right: leg("right"), seat };
}
