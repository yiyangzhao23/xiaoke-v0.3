// What happens to her without a line: her weight goes too far, and a step has to save
// her, or she falls. weight/ finds out when that is so; here her plans change for it.
import { degree, turned, type Quat, type Vec } from "../maths/index.ts";
import type { Lies } from "../score/index.ts";
import type { Carry } from "./carry.ts";
import type { Asks, Parts } from "./her/index.ts";
import type { Motion } from "./types.ts";

// On which side she lies when her hips are turned so, and the way she would face if
// she stood, in degrees.
function lyingBy(q: Quat): { lies: Lies; yaw: number } {
  const [left, up, front] = [
    turned(q, [1, 0, 0]),
    turned(q, [0, 1, 0]),
    turned(q, [0, 0, 1]),
  ];
  const lies: Lies =
    Math.abs(front[1]) >= Math.abs(left[1])
      ? front[1] < 0
        ? "front"
        : "back"
      : left[1] < 0
        ? "left"
        : "right";
  const [x, , z] = up;
  const ways: Record<Lies, number> = {
    ...{ back: Math.atan2(-x, -z), front: Math.atan2(x, z) },
    ...{ left: Math.atan2(-z, x), right: Math.atan2(z, -x) },
  };
  return { lies, yaw: ways[lies] / degree };
}

// What can happen to one body: Motion says what each of them is.
export function createHappens(
  parts: Parts,
  asks: Asks,
  carry: Carry,
): Pick<Motion, "caught" | "fell"> {
  const { her, ground, legs, posture, hands } = parts;
  // Her feet have something else to do.
  const stays = () => {
    asks.goes.stop(parts.now);
    asks.treads.stop(parts.now);
  };
  return {
    caught(how) {
      if (!legs.up() || !ground.caught(parts.now, how)) return false;
      stays();
      return true;
    },
    fell({ p, q }: { p: Vec; q: Quat }) {
      const { lies, yaw } = lyingBy(q);
      asks.stop(parts.now);
      carry.fell();
      // Where her hips are then, as she stands, tells where that is.
      legs.lay(lies);
      ground.lay([0, 0, yaw]);
      posture.rest();
      const at = ground.outside(her.body.hips.p);
      ground.lay([p[0] - at[0], p[2] - at[2], yaw]);
      asks.keeps.left.stop(parts.now);
      asks.keeps.right.stop(parts.now);
      hands.holding.drop();
      hands.lay();
      return { lies };
    },
  };
}
