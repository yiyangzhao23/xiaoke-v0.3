// The fingers of a hand in one frame: on their way from one shape to another, curled
// one after the other by a movement, and never quite still. How the joints turn for
// that: ../hand/fingers.ts.
import { clamp, drift, mix, type Quat } from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";
import { beat } from "../../timing/index.ts";
import type { Arm } from "../arm/index.ts";
import { fingerTurns } from "../hand/index.ts";

// How all finger joints are turned at a time. Clock is the time of her small unrest.
export function fingersAt(
  side: Side,
  a: Arm,
  t: number,
  dt: number,
  clock: number,
): Record<string, Quat> {
  const s = side === "left" ? 1 : -1;
  const held = a.fingers.at(t);
  const move = a.hand.move;
  const since = t - a.begun - a.travel * 0.72;
  // How far a finger is bent by the movement, 0 to 1.
  const curled = (i: number) =>
    move
      ? clamp(
          beat(
            move,
            "curl",
            since - (move.ripple * i) / move.rate,
            a.feel,
            a.vary,
          ) * mix(1, a.feel.size, 0.5),
          0,
          1,
        )
      : 0;
  const v = a.fingers.with(
    held.map((straight, i) =>
      i < 5 && move?.parts.curl ? -straight * curled(i) : 0,
    ),
    dt,
  );
  const curl = (i: number) => {
    const straight = clamp(v[i], 0, 1.06);
    // Fingers are never quite straight, and never quite still.
    return clamp(
      1 -
        straight +
        0.045 +
        0.02 * i +
        0.012 * drift(30 + i * 3 + s, clock * 0.5),
      0,
      1.05,
    );
  };
  return fingerTurns(side, [0, 1, 2, 3, 4].map(curl), v.slice(5));
}
