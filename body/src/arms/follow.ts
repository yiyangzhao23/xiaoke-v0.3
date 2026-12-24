// When a hand goes up or out, the rest of her goes with it a little.
import { clamp, mix } from "../maths/index.ts";
import type { Posture } from "../posture/index.ts";
import type { Arm, Arms } from "./arm/index.ts";

// How far up and ahead a hand has gone, 0 to about 1.
function pull(a: Arm) {
  const at = a.cue && a.hand.at;
  if (!at || at.loose) return { up: 0, ahead: 0 };
  const high =
    at.on === "crown"
      ? 1
      : at.on !== "chest" && at.on !== "hips"
        ? at.on === "arm"
          ? clamp(at.at[1], 0, 1)
          : 0.55
        : clamp((at.at[1] + 0.7) / 2.2, 0, 1.1);
  return {
    up: high * mix(0.6, 1, a.feel.life / 2) * a.feel.size,
    ahead:
      at.on === "chest"
        ? clamp((at.at[2] - 1.1) / 1, 0, 1)
        : at.on === "arm"
          ? clamp(at.at[2], 0, 1)
          : 0,
  };
}

// Tells the rest of her, once for each time that a hand has left for somewhere.
export function createFollow(
  arm: Arms,
  posture: Pick<Posture, "follow">,
): (t: number) => void {
  let followed = "";
  return (t) => {
    const key = `${arm.left.begun}|${arm.right.begun}`;
    if (key === followed) return;
    followed = key;
    const l = pull(arm.left);
    const r = pull(arm.right);
    const f = arm.right.cue ? arm.right.feel : arm.left.feel;
    posture.follow(
      t,
      [
        3.6 * (r.up - l.up),
        5 * (r.ahead - l.ahead) + 1.5 * (r.up - l.up),
        2.5 * Math.max(l.ahead, r.ahead) - 1.2 * Math.min(l.up, r.up),
      ],
      f,
    );
  };
}
