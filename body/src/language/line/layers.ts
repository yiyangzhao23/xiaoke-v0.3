// Puts one score on top of another, and turns one to her other side.
import { other, type Lies, type Pose, type Score } from "../../score/index.ts";
import { sideways } from "../book/index.ts";
import { overHand } from "../hand/index.ts";

// What is written later covers what was written before; what it does not mention
// stays. With onlyWhatIsThere, no part of her comes in that was not there before.
export function over(under: Score, top: Score, onlyWhatIsThere = false): Score {
  const out: Score = { ...under };
  for (const side of ["left", "right"] as const)
    if (top[side] && (!onlyWhatIsThere || under[side]))
      out[side] = overHand(under[side], top[side]);
  for (const name of ["head", "eyes", "face", "body", "go", "feet"] as const)
    if (top[name] && (!onlyWhatIsThere || under[name]))
      Object.assign(out, { [name]: top[name] });
  if (top.feel) out.feel = { ...under.feel, ...top.feel };
  if (top.draw !== undefined) out.draw = top.draw;
  if (top.view) out.view = top.view;
  return out;
}
const swapped = (lies?: Lies) =>
  lies === "left" || lies === "right" ? other[lies] : lies;
const flipped = (pose?: Pose): Pose | undefined =>
  pose && {
    set: Object.fromEntries(
      Object.entries(pose.set).map(([n, v]) => [n, sideways.has(n) ? -v : v]),
    ),
    moves: pose.moves.map((m) => ({
      ...m,
      parts: Object.fromEntries(
        Object.entries(m.parts).map(([n, [far, late]]) => [
          n,
          [sideways.has(n) ? -far : far, late] as const,
        ]),
      ),
    })),
    rests: pose.rests && {
      ...pose.rests,
      ...{ left: pose.rests.right, right: pose.rests.left },
      lies: swapped(pose.rests.lies),
    },
  };
// The same with her left and right changed.
export function mirrored(score: Score): Score {
  const out: Score = { ...score };
  delete out.left;
  delete out.right;
  if (score.left) out.right = score.left;
  if (score.right) out.left = score.right;
  if (score.head) out.head = flipped(score.head);
  if (score.body) out.body = flipped(score.body);
  if (score.go) {
    const { turn, side, face } = score.go;
    out.go = { ...score.go, turn: -turn, side: -side, face: face && -face };
  }
  if (score.feet) {
    const { left, right, air } = score.feet;
    out.feet = { left: right, right: left, air };
  }
  if (score.eyes) out.eyes = { ...score.eyes, turn: -score.eyes.turn };
  if (score.face?.wink && score.face.wink !== "either")
    out.face = { ...score.face, wink: other[score.face.wink] };
  return out;
}
