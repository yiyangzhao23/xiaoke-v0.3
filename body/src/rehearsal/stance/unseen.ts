// What of her the player cannot see: outside the picture, below its edge, behind
// herself.
import { across, dot, size, sub, type Vec } from "../../maths/index.ts";
import type { Side } from "../../score/index.ts";
import { angle, away, flat, her, sides, type Stand } from "./stand.ts";

/** What is hidden, or nothing if all of her is seen. */
export function unseen(s: Stand): string | undefined {
  const { joint: j, seen, player } = s;
  const covered = (p: Vec) => seen(p)[1] < -1;
  const outside = (p: Vec) => Math.abs(seen(p)[0]) > 1 || seen(p)[1] > 1;
  // Her shoes are below the joints of her feet.
  const sole = (side: Side) =>
    sub(j[side + "Foot"], [0, s.rest[side + "Foot"][1] / 2, 0]);
  const inside = (p: Vec) => !covered(p) && !outside(p);
  if (!inside(j.head) && !inside(j.hips)) {
    const some = (bone: string) => sides.some((side) => inside(j[side + bone]));
    if (some("LowerLeg")) return "对方只看得见你的腿";
    if (some("Foot")) return "对方只看得见你的脚";
    const hands = sides.filter((side) => inside(s.palm[side]));
    if (!hands.length) return "对方看不见你";
    return `对方只看得见你的${hands.map((side) => `${her[side]}手`).join("、")}`;
  }
  const below = covered(j.neck)
    ? "脖子以下"
    : covered(j.hips)
      ? "腰以下"
      : covered(j.leftLowerLeg) && covered(j.rightLowerLeg)
        ? "膝盖以下"
        : covered(sole("left")) && covered(sole("right"))
          ? "脚"
          : "";
  const what = below ? [below] : [];
  if (outside(j.head) || angle(s.head.front, sub(player, j.head)) > away)
    what.unshift("脸");
  for (const side of sides) {
    const p = s.palm[side];
    if (below && covered(p) && p[1] < j.hips[1] + 0.1) continue; // said already
    if (covered(p) || outside(p) || behind(s, p)) what.push(`${her[side]}手`);
  }
  return what.length ? `对方看不见你的${what.join("、")}` : undefined;
}
// Whether her own body is between a point and the player.
function behind({ joint: j, player }: Stand, p: Vec): boolean {
  if (p[1] < j.hips[1] - 0.1 || p[1] > j.neck[1]) return false;
  const way = flat(sub(player, j.hips));
  const from = sub(p, j.hips);
  const level: Vec = [from[0], 0, from[2]];
  const wide = size(sub(j.leftUpperArm, j.rightUpperArm));
  return dot(level, way) < -0.06 && size(across(level, way)) < 0.38 * wide;
}
