// Her head and her body with the limits of what they can do, and where she goes when
// what is said of her body takes her somewhere.
import type { Go, Pose } from "../../score/index.ts";
import { bounded, words, type Note } from "../book/index.ts";
import { goes, nowhere } from "./go.ts";
import { readPose } from "./pose.ts";

// How she holds and moves her head.
export function readHead(
  value: unknown,
  note: Note,
  base?: Pose,
): Pose | undefined {
  const pose = readPose(value, words.head, "head", note, base);
  if (pose) pose.set = bounded(pose.set, "head");
  return pose;
}

// How she holds herself, and where she goes. Her upper body alone turns only
// so far, and past that her feet go with it.
export function readBody(
  value: unknown,
  note: Note,
  base?: Pose,
): { pose?: Pose; go?: Go } {
  const way = nowhere();
  const pose: Pose | undefined =
    value === null
      ? { set: {}, moves: [] } // as she stands by herself
      : readPose(value, words.body, "body", note, base, way);
  if (!pose) return {};
  const go = bounded(way, "go");
  // "turn away": the word that says where to is the one that counts.
  if (go.face !== undefined) go.turn = 0;
  const turn = pose.set.turn ?? 0;
  if (Math.abs(turn) > 35) {
    go.turn += turn;
    delete pose.set.turn;
  } else if (go.turn && Math.abs(go.turn) <= 20) {
    pose.set.turn = turn + go.turn;
    go.turn = 0;
  }
  pose.set = bounded(pose.set, "body");
  if (!goes(go)) return { pose };
  const holds =
    pose.rests || pose.moves.length > 0 || Object.keys(pose.set).length > 0;
  return holds ? { pose, go } : { go };
}
