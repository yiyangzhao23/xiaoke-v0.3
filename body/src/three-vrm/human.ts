// What all of this folder asks a VRM model: which node is which human bone, what
// holds a corner of a mesh, and which way the model looks.
import type {
  BufferAttribute,
  InterleavedBufferAttribute,
  Object3D,
} from "three";
import type { VRM, VRMHumanBoneName } from "@pixiv/three-vrm";

/** The numbers of a mesh for each of its corners. */
export type Values = BufferAttribute | InterleavedBufferAttribute;

/**
 * The bone that a frame is written to, or nothing if the model has none of that
 * name. It stands in the T pose when it is not turned, whatever the file has.
 */
export const boneOf = (vrm: VRM, name: string): Object3D | null =>
  vrm.humanoid.getNormalizedBoneNode(name as VRMHumanBoneName);
/** The same for a bone that every model has. */
export function sureBone(
  vrm: VRM,
  name: "hips" | "head" | `${"left" | "right"}Hand`,
): Object3D {
  const bone = boneOf(vrm, name);
  if (!bone) throw new Error(`the model has no ${name}`);
  return bone;
}
/** The bone of the file itself, on which its meshes, hair and skirt hang. */
export const rawBoneOf = (vrm: VRM, name: string): Object3D | null =>
  vrm.humanoid.getRawBoneNode(name as VRMHumanBoneName);

/** -1 for older VRM files, which look the other way: their x and z are turned. */
export const facingOf = (vrm: VRM): 1 | -1 =>
  vrm.meta.metaVersion === "0" ? -1 : 1;

/** The human bones among the nodes of the file. */
export type Human = {
  bones: ReadonlyMap<Object3D, string>;
  /** The nearest human bone from this node upwards. */
  holder(node: Object3D | null): { node: Object3D; name: string } | undefined;
};
/** Looks them up once. */
export function humanOf(vrm: VRM): Human {
  const bones = new Map<Object3D, string>();
  for (const [name, bone] of Object.entries(vrm.humanoid.humanBones))
    bones.set(bone.node, name);
  return {
    bones,
    holder(node) {
      for (; node; node = node.parent) {
        const name = bones.get(node);
        if (name) return { node, name };
      }
    },
  };
}

/** Which of the four bones that hold a corner holds it most: 0 to 3. */
export function strongest(weight: Values, corner: number): number {
  let most = 0;
  for (let k = 1; k < 4; k++)
    if (weight.getComponent(corner, k) > weight.getComponent(corner, most))
      most = k;
  return most;
}
