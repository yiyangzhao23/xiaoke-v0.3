// How thick she is at a few heights, clothes and all, and the top of the hair or
// hat right above her head.
import { Mesh, SkinnedMesh, Vector3 } from "three";
import type { VRM } from "@pixiv/three-vrm";
import type { Figure } from "../../figure/index.ts";
import { facingOf, humanOf, strongest } from "../human.ts";

const torsoBones = /^(hips|spine|chest|upperChest)$/;

/** Single things that stick out do not count. */
export function outline(
  vrm: VRM,
  joint: Figure["joint"],
): Pick<Figure, "crown" | "bands"> {
  const human = humanOf(vrm);
  const width = joint.leftUpperArm[0] - joint.rightUpperArm[0];
  const top = joint.leftUpperArm[1];
  const bands = [0.2, 0.55, 0.95, 1.35, 1.75, 2.15].map((k) => ({
    y: top - k * width,
    front: [] as number[],
    behind: [] as number[],
    side: [] as number[],
  }));
  let crown = joint.head[1] + 0.2;
  const v = new Vector3();
  const s = facingOf(vrm);
  vrm.scene.updateWorldMatrix(true, true);
  const inverse = vrm.scene.matrixWorld.clone().invert();
  vrm.scene.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const at = node.geometry.getAttribute("position");
    const skin = node.geometry.getAttribute("skinIndex");
    const weight = node.geometry.getAttribute("skinWeight");
    const names =
      node instanceof SkinnedMesh
        ? node.skeleton.bones.map((bone) => human.holder(bone)?.name ?? "")
        : [];
    const own = human.holder(node)?.name ?? "";
    const place = inverse.clone().multiply(node.matrixWorld);
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i).applyMatrix4(place);
      const x = v.x * s,
        z = v.z * s;
      if (
        v.y > crown &&
        Math.hypot(x - joint.head[0], z - joint.head[2]) < 0.07
      )
        crown = v.y;
      const band = bands.find((b) => Math.abs(b.y - v.y) < 0.11 * width);
      if (!band) continue;
      const name = names.length
        ? names[skin.getComponent(i, strongest(weight, i))]
        : own;
      if (!torsoBones.test(name)) continue;
      if (Math.abs(x) < 0.32 * width)
        (z > 0 ? band.front : band.behind).push(z);
      if (Math.abs(z) < 0.25 * width) band.side.push(Math.abs(x));
    }
  });
  const most = (values: number[], or: number) => {
    values.sort((p, q) => Math.abs(p) - Math.abs(q));
    return values[Math.floor(values.length * 0.93)] ?? or;
  };
  return {
    crown,
    bands: bands.map((b) => ({
      y: b.y,
      front: most(b.front, 0.42 * width),
      back: most(b.behind, -0.35 * width),
      side: most(b.side, 0.5 * width),
    })),
  };
}
