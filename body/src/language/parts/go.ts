// Where she goes and how she turns: words such as "turn right 90" and "step left x2"
// added up into one way.
import type { Go } from "../../score/index.ts";
import type { Found, GoWord, PoseWord } from "../book/index.ts";

export const nowhere = (): Go => ({
  turn: 0,
  side: 0,
  near: 0,
  jump: 0,
  times: 1,
});
// Whether it takes her anywhere, or turns her.
export const goes = (go: Go): boolean =>
  !!(go.turn || go.side || go.near || go.jump) ||
  go.to !== undefined ||
  go.face !== undefined;

// Adds one word to the way. `own` is what the word itself means; its numbers are in
// `said`, and mirror is -1 for her right side.
export function addTo(
  go: Go,
  own: GoWord,
  said: Found<PoseWord>,
  mirror: number,
): void {
  const count = (said.times ?? 1) * mirror;
  if (own.turn)
    // A number after it is degrees, unless it is a part of what it means.
    go.turn +=
      count *
      (said.given && Math.abs(said.amount) > 3 ? 1 : own.turn) *
      said.amount;
  if (own.jump) {
    go.jump = Math.max(go.jump, own.jump * Math.abs(said.amount));
    go.times = Math.max(go.times, said.times ?? 1);
    if (said.side) go.side += mirror;
    return;
  }
  // Without a side, a step is one closer.
  if (own.side && said.side) go.side += count * own.side * said.amount;
  else if (own.side || own.near)
    go.near += Math.abs(count) * (own.near ?? 1) * said.amount;
  if (own.to !== undefined) go.to = own.to;
  // "turn away from you": the first direction is the one she turns to.
  if (own.face !== undefined) go.face ??= own.face * mirror;
}
