// How she is now, in one short line for her own mind: read from where her
// bones really are, and not from what she asked for. Where the two differ,
// the line says so. Each part of the line has a file of its own.
import { describeHands } from "./hands.ts";
import { describeHead } from "./head.ts";
import { describePosture } from "./posture.ts";
import { waysOf, type Stand } from "./stand.ts";
import { unseen } from "./unseen.ts";

/** The line, in Chinese. */
export function describeStance(s: Stand): string {
  const ways = waysOf(s);
  const hidden = unseen(s);
  return [
    ...describePosture(s, ways),
    ...describeHands(s, ways),
    ...describeHead(s, ways),
    ...(hidden ? [hidden] : []),
    ...(s.doing ? [`正在${s.doing}`] : []),
  ].join("，");
}
