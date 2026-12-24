// How the joints of a hand are turned for a shape of its fingers. When the fingers
// move from one shape to another is in ../moving/fingers.ts.
import {
  about,
  clamp,
  degree,
  mix,
  mul,
  type Quat,
} from "../../maths/index.ts";
import type { Fingers, Side } from "../../score/index.ts";

// The turns of all finger joints, from how far each finger is bent.
export function fingerTurns(
  side: Side,
  curls: number[],
  [fan, pinch, hook, opposed]: number[],
): Record<string, Quat> {
  const s = side === "left" ? 1 : -1;
  const turns: Record<string, Quat> = {};
  const flex = (deg: number) => about([0, 0, 1], -s * deg * degree);
  const spread = (deg: number) => about([0, 1, 0], -s * deg * degree);
  ["Index", "Middle", "Ring", "Little"].forEach((name, k) => {
    const c = curls[k + 1];
    const wide = [9, 0.5, -8, -17][k] * fan * (1 - c * 0.9);
    // A hooked finger keeps its knuckle straight and bends further out. A
    // beak, hook under 0, bends at the knuckle and stays flat.
    const flat = 1 + 0.75 * Math.min(0, hook);
    const bent = [
      Math.min(92, c * 84 * (1 - 0.8 * hook)),
      c * 98 * flat,
      c * 62 * flat,
    ];
    const met = [58, 52, 22]; // where it meets the thumb
    const angle = (i: number) =>
      mix(bent[i], met[i], k === 0 ? clamp(pinch, 0, 1) : 0);
    turns[`${side}${name}Proximal`] = mul(spread(wide), flex(angle(0)));
    turns[`${side}${name}Intermediate`] = flex(angle(1));
    turns[`${side}${name}Distal`] = flex(angle(2));
  });
  // The thumb folds under the hand, or stands away from it.
  const c = curls[0];
  const thumb = (turnIn: number, under0: number, rollIn: number) =>
    mul(
      about([0, 1, 0], s * turnIn * degree),
      mul(
        about([0, 0, 1], -s * under0 * degree),
        about([1, 0, 0], rollIn * degree),
      ),
    );
  const close = (1 - fan) * (1 - c);
  // Meeting the index finger, or standing opposite all of them.
  const p = clamp(Math.max(pinch, opposed), 0, 1);
  const open01 = p && opposed / Math.max(pinch, opposed);
  turns[`${side}ThumbMetacarpal`] = thumb(
    mix(mix(-8, 22, c) + 14 * close, 12, p),
    mix(mix(2, 34, c), 34, p),
    mix(mix(0, 40, c), 38, p),
  );
  turns[`${side}ThumbProximal`] = thumb(
    mix(mix(-4, 40, c), mix(18, 6, open01), p),
    mix(mix(0, 14, c), 8, p),
    0,
  );
  turns[`${side}ThumbDistal`] = thumb(
    mix(mix(-6, 46, c), mix(24, 6, open01), p),
    mix(mix(0, 8, c), 4, p),
    0,
  );
  return turns;
}

// The same for a shape as a line gives it, fingers a little relaxed.
export const shapeTurns = (side: Side, f: Fingers): Record<string, Quat> =>
  fingerTurns(
    side,
    f.straight.map((v, i) => 1 - v + 0.045 + 0.02 * i),
    [f.fan, f.pinch, f.hook, f.opposed],
  );
