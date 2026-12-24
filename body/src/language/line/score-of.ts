// What a line says at one moment, without its lists and what comes after it: each
// field is read by the file for that part of her, in ../hand and ../parts.
import type { Score } from "../../score/index.ts";
import { readFeel, type Note } from "../book/index.ts";
import { overHand, readHand } from "../hand/index.ts";
import {
  readBody,
  readDrawing,
  readEyes,
  readFace,
  readFeet,
  readHead,
  readView,
} from "../parts/index.ts";
import type { Line } from "./fields.ts";

// `line` is in order (fields.ts); `base` is what she does now, for "now".
export function scoreOf(line: Line, note: Note, base: Score = {}): Score {
  const score: Score = {};
  const own: Note = { ...note, feel: {} };
  if ("both" in line) {
    const quiet = { ...own, ignored: [] };
    score.left = readHand(line.both, own, "left", base.left);
    score.right = readHand(line.both, quiet, "right", base.right);
  }
  for (const side of ["left", "right"] as const)
    if (side in line)
      score[side] = overHand(
        score[side],
        readHand(line[side], own, side, base[side]),
      );
  if ("head" in line) score.head = readHead(line.head, own, base.head);
  const treads = "feet" in line ? readFeet(line.feet, own) : undefined;
  if (treads) score.feet = treads;
  // Where her feet go may be said of them or of her body.
  for (const part of ["body", "feet"] as const)
    if (part in line && !(part === "feet" && treads)) {
      const { pose, go } = readBody(line[part], own, base.body);
      if (pose) score.body = pose;
      if (go) score.go = go;
    }
  if ("eyes" in line) score.eyes = readEyes(line.eyes, own, base.eyes);
  if ("face" in line) score.face = readFace(line.face, own, base.face);
  if ("draw" in line) {
    score.draw = readDrawing(line.draw);
    if (score.draw === undefined)
      note.ignored.push("the drawing, which broke off");
  }
  if ("view" in line) score.view = readView(line.view, own);
  Object.assign(own.feel, readFeel(line.feel, own));
  if (Object.keys(own.feel).length) score.feel = own.feel;
  return score;
}
