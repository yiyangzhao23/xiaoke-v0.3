// What stands in the way of something that flies: the parts of what does not
// move, as boxes. What lies flat is in nobody's way.
import type { Box, Part } from "@xiaoke/body";
import type { Furniture, RoomFile, Vec } from "./file.ts";
import { degree } from "./measure.ts";

/** How wide, high and deep a part is; nothing for a ring. */
function sizeOf(part: Part): Vec | undefined {
  if ("box" in part) return part.box;
  if ("ball" in part) return part.ball;
  if (!("round" in part)) return undefined;
  const [below, above, high] = part.round;
  const wide = 2 * Math.max(below, above);
  return [wide, high, wide];
}

function boxOf(t: Furniture, part: Part): Box[] {
  const [w, h, d] = sizeOf(part) ?? [0, 0, 0];
  if (!h) return [];
  const [x, y, z] = part.at ?? [0, 0, 0];
  const f = t.face * degree;
  return [
    {
      at: [
        t.at[0] + x * Math.cos(f) + z * Math.sin(f),
        t.at[1] + y + h / 2,
        t.at[2] - x * Math.sin(f) + z * Math.cos(f),
      ],
      half: [w / 2, h / 2, d / 2],
      turn: t.face,
    },
  ];
}

/** Every box in the room that a thing can fly against. */
export const boxesOf = (file: RoomFile): Box[] =>
  file.things
    .filter((t) => !t.hold && t.size[1] >= 0.05)
    .flatMap((t) => t.shape.flatMap((part) => boxOf(t, part)));
