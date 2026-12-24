// The model in the pose its file was bound in: everything is read there, so it
// does not matter how she stands at the moment.
import { Matrix4, SkinnedMesh, Vector3, type Mesh, type Object3D } from "three";
import type { VRM } from "@pixiv/three-vrm";
import type { Vec } from "../../maths/index.ts";
import {
  facingOf,
  humanOf,
  strongest,
  type Human,
  type Values,
} from "../human.ts";

/** A mesh as it hangs on her. */
export type Hung = {
  place: Matrix4; // from its own space to the space of the file
  /** The human bone that holds a corner. */
  holder(corner: number): string;
};
export type Bound = {
  joint: Record<string, Vec>; // where each human bone begins
  /** The same point with x to her left and z to the front, however old the file. */
  own(p: Vector3): Vec;
  /** Nothing for a mesh that hangs on no part of her. */
  hung(mesh: Mesh): Hung | undefined;
};

/** Where everything was in that pose. */
export function boundPose(vrm: VRM): Bound {
  const { scene } = vrm;
  scene.updateWorldMatrix(true, true);
  const human = humanOf(vrm);
  const s = facingOf(vrm);
  const own = (p: Vector3): Vec => [p.x * s, p.y, p.z * s];

  // Where each bone was when the figure was bound to its bones.
  const bound = new Map<Object3D, Matrix4>();
  scene.traverse((node) => {
    if (node instanceof SkinnedMesh)
      node.skeleton.bones.forEach((bone, i) => {
        if (!bound.has(bone))
          bound.set(bone, node.skeleton.boneInverses[i].clone().invert());
      });
  });
  const boundOf = (bone: Object3D) => bound.get(bone) ?? bone.matrixWorld;
  const v = new Vector3();
  const joint: Record<string, Vec> = {};
  for (const [node, name] of human.bones)
    joint[name] = own(v.setFromMatrixPosition(boundOf(node)));

  return {
    ...{ joint, own },
    hung(mesh) {
      if (mesh instanceof SkinnedMesh)
        return { place: mesh.bindMatrix, holder: holderIn(mesh, human) };
      const on = human.holder(mesh);
      if (!on) return;
      const place = boundOf(on.node)
        .clone()
        .multiply(on.node.matrixWorld.clone().invert())
        .multiply(mesh.matrixWorld);
      return { place, holder: () => on.name };
    },
  };
}

function holderIn({ geometry, skeleton }: SkinnedMesh, human: Human) {
  const names = skeleton.bones.map((bone) => human.holder(bone)?.name);
  const skin: Values = geometry.getAttribute("skinIndex");
  const weight: Values = geometry.getAttribute("skinWeight");
  return (i: number) =>
    names[skin.getComponent(i, strongest(weight, i))] ?? "hips";
}
