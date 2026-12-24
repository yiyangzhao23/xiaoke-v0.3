// Where her mouth and her chin are.
import { Vector3 } from "three";
import { VRMExpressionMorphTargetBind, type VRM } from "@pixiv/three-vrm";
import type { Figure } from "../../figure/index.ts";
import type { Vec } from "../../maths/index.ts";
import { facingOf } from "../human.ts";

/**
 * Her mouth is where the face moves when it opens, and her chin is the lowest of
 * that. In a face that does not open they are where most faces have them.
 */
export function mouthOf(
  vrm: VRM,
  eyes: Vec,
  head: Vec,
): Pick<Figure, "mouth" | "chin"> {
  const unit = eyes[1] - head[1];
  const guess: Pick<Figure, "mouth" | "chin"> = {
    mouth: [0, eyes[1] - 0.9 * unit, head[2] + 1.7 * unit],
    chin: [0, eyes[1] - 1.45 * unit, head[2] + 1.4 * unit],
  };
  const s = facingOf(vrm);
  const inverse = vrm.scene.matrixWorld.clone().invert();
  const v = new Vector3();
  const seen: { y: number; z: number; far: number }[] = [];
  for (const bind of vrm.expressionManager?.getExpression("aa")?.binds ?? []) {
    if (!(bind instanceof VRMExpressionMorphTargetBind)) continue;
    const mesh = bind.primitives[0];
    const moved = mesh?.geometry.morphAttributes.position?.[bind.index];
    if (!moved || !mesh.geometry.morphTargetsRelative) continue;
    const at = mesh.geometry.getAttribute("position");
    const place = inverse.clone().multiply(mesh.matrixWorld);
    for (let i = 0; i < at.count; i++) {
      const far = Math.hypot(moved.getX(i), moved.getY(i), moved.getZ(i));
      if (far < 1e-4) continue;
      v.fromBufferAttribute(at, i).applyMatrix4(place);
      seen.push({ y: v.y, z: v.z * s, far });
    }
  }
  if (seen.length < 20) return guess;
  const whole = seen.reduce((n, p) => n + p.far, 0);
  const y = seen.reduce((n, p) => n + p.y * p.far, 0) / whole;
  const low = Math.min(...seen.map((p) => p.y));
  const front = (from: number, to: number) =>
    Math.max(...seen.filter((p) => p.y >= from && p.y <= to).map((p) => p.z));
  return {
    mouth: [0, y, front(y - 0.01, y + 0.01)],
    chin: [0, low, front(low, low + 0.01)],
  };
}
