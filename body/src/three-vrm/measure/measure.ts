// Measures a model in its T pose: where its joints are, how far its hands reach,
// how thick it is. All that her movements know of the model is this Figure.
import { Quaternion, Vector3, type Object3D } from "three";
import type { VRM } from "@pixiv/three-vrm";
import type { Figure } from "../../figure/index.ts";
import type { Vec } from "../../maths/index.ts";
import { boneOf, facingOf, sureBone } from "../human.ts";
import { mouthOf } from "./mouth.ts";
import { outline } from "./outline.ts";

/** What a bone hangs on, for those that a model need not have. */
export const parents: Record<string, string> = {
  spine: "hips",
  chest: "spine",
  upperChest: "chest",
  neck: "upperChest",
  head: "neck",
  leftShoulder: "upperChest",
  rightShoulder: "upperChest",
};
const needed = [
  "hips",
  "spine",
  "chest",
  "upperChest",
  "neck",
  "head",
  ...["left", "right"].flatMap((s) =>
    [
      "Shoulder",
      "UpperArm",
      "LowerArm",
      "Hand",
      "UpperLeg",
      "LowerLeg",
      "Foot",
    ].map((n) => s + n),
  ),
];

const ends = ["left", "right"].flatMap((s) =>
  [
    ...["ThumbMetacarpal", "ThumbProximal", "ThumbDistal"],
    ...["IndexProximal", "IndexIntermediate", "IndexDistal"],
  ].map((n) => s + n),
);

/** It leaves her as she was, but with her hips where they are at rest. */
export function measure(vrm: VRM): Figure {
  const upright = inRest(vrm);
  const root = vrm.humanoid.normalizedHumanBonesRoot;
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  const s = facingOf(vrm);
  const place = (node: Object3D): Vec => {
    const v = new Vector3()
      .setFromMatrixPosition(node.matrixWorld)
      .applyMatrix4(inverse);
    return [v.x * s, v.y, v.z * s];
  };
  const placeOf = (name: string): Vec | undefined => {
    const bone = boneOf(vrm, name);
    return bone ? place(bone) : undefined;
  };
  const hips = place(sureBone(vrm, "hips"));

  const joint: Record<string, Vec> = {};
  for (const name of needed) {
    let from: string | undefined = name;
    while (from && !boneOf(vrm, from)) from = parents[from];
    joint[name] = (from && placeOf(from)) || hips;
  }
  // The fingers that tell where their ends are, if the character has them.
  for (const name of ends) {
    const at = placeOf(name);
    if (at) joint[name] = at;
  }
  const eye = placeOf("leftEye");
  const eyes: Vec = eye
    ? [0, eye[1], eye[2]]
    : [0, joint.head[1] + 0.06, joint.head[2]];
  const tip = placeOf("leftMiddleDistal");
  const reach = tip
    ? (tip[0] - joint.leftHand[0]) * 1.29
    : (joint.leftHand[0] - joint.leftLowerArm[0]) * 0.6;
  upright.end();
  // It brings the places of the meshes up to date, which her mouth needs too.
  const shape = outline(vrm, joint);
  return {
    ...{ joint, eyes, reach },
    ...mouthOf(vrm, eyes, joint.head),
    ...shape,
  };
}

// Puts her into the T pose until it ends.
function inRest(vrm: VRM): { end(): void } {
  const saved: [Object3D, Quaternion][] = [];
  for (const name of Object.keys(vrm.humanoid.humanBones)) {
    const node = boneOf(vrm, name);
    if (!node) continue;
    saved.push([node, node.quaternion.clone()]);
    node.quaternion.identity();
  }
  const rest = vrm.humanoid.normalizedRestPose.hips?.position;
  if (rest) sureBone(vrm, "hips").position.set(...rest);
  return {
    end() {
      for (const [node, q] of saved) node.quaternion.copy(q);
    },
  };
}
