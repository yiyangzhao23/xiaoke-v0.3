// How far each shape of the face moves it.
import { VRMExpressionMorphTargetBind, type VRM } from "@pixiv/three-vrm";

/** By the name of the shape, in metres, at the corner that it moves most. */
export function movesOf(vrm: VRM): Record<string, number> {
  const moves: Record<string, number> = {};
  for (const { expressionName, binds } of vrm.expressionManager?.expressions ??
    []) {
    if (/^look/i.test(expressionName)) continue; // the eyes have their own way
    let far = 0;
    for (const bind of binds) {
      if (!(bind instanceof VRMExpressionMorphTargetBind)) continue;
      for (const { geometry } of bind.primitives) {
        const by = geometry.morphAttributes.position?.[bind.index];
        if (!by || !geometry.morphTargetsRelative) continue;
        for (let i = 0; i < by.count; i++)
          far = Math.max(
            far,
            bind.weight * Math.hypot(by.getX(i), by.getY(i), by.getZ(i)),
          );
      }
    }
    moves[expressionName] = far;
  }
  return moves;
}
