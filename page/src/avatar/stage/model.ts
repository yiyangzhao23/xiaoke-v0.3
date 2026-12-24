// Her file made into a figure that stands with her arms down, ready to be measured
// and drawn. What the file must be is in container.ts.
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import {
  VRMLoaderPlugin,
  VRMUtils,
  type VRM,
  type VRMHumanBoneName,
} from "@pixiv/three-vrm";
import { checkContainer } from "./container.ts";

type Turns = readonly [x: number, y: number, z: number];

// Her arms hang while she is measured.
const relaxed: readonly (readonly [VRMHumanBoneName, Turns])[] = [
  ["leftUpperArm", [0.05, 0, 1.33]],
  ["rightUpperArm", [0.05, 0, -1.33]],
  ["leftLowerArm", [0, -0.08, 0]],
  ["rightLowerArm", [0, 0.08, 0]],
];

/** Reads her file. Throws, in words for the player, if it cannot be used. */
export async function readModel(bytes: ArrayBuffer): Promise<VRM> {
  checkContainer(bytes);
  const loader = new GLTFLoader();
  loader.register((parser) => new VRMLoaderPlugin(parser));
  const gltf = await loader.parseAsync(bytes, "");
  const vrm: VRM | undefined = gltf.userData.vrm;
  if (vrm) return vrm;
  VRMUtils.deepDispose(gltf.scene);
  throw new Error("无法读取 VRM 骨骼");
}

/** Turns her to the first view and lets her arms hang. */
export function settle(vrm: VRM): void {
  VRMUtils.rotateVRM0(vrm);
  for (const [name, turns] of relaxed)
    vrm.humanoid.getNormalizedBoneNode(name)?.rotation.set(...turns);
  vrm.scene.traverse((node) => (node.frustumCulled = false));
}
