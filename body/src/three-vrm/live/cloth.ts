// Her hair and her skirt: what the model's own springs do with them is made to
// fit how she moves. They hang free of her arms, fall when she is tipped over, and
// lie on the floor.
import { Quaternion, Vector3, type Object3D } from "three";
import {
  VRMSpringBoneCollider,
  VRMSpringBoneColliderShapePlane,
  type VRM,
} from "@pixiv/three-vrm";
import {
  back,
  clamp,
  mix,
  mul,
  still,
  turned,
  type Quat,
} from "../../maths/index.ts";
import type { Frame } from "../../motion/index.ts";
import { rawBoneOf } from "../human.ts";

type Bones = Frame["bones"];

/** What it gives has to be told how her bones are turned, before each frame. */
export function createCloth(vrm: VRM): (bones: Bones) => void {
  freeHair(vrm);
  const softens = soften(vrm);
  const holds = holdSkirt(vrm);
  layFloor(vrm);
  return (bones) => {
    const tipped = tippedOver(bones);
    holds(bones, tipped[0]);
    softens(tipped);
  };
}

const jointsOf = (vrm: VRM) => [...(vrm.springBoneManager?.joints ?? [])];

// Long hair that rests on her arms is thrown about when they move. It keeps
// off her head and body, and falls past her arms.
function freeHair(vrm: VRM) {
  const arms = new Set<Object3D>();
  for (const s of ["left", "right"])
    for (const n of ["UpperArm", "LowerArm", "Hand"]) {
      const node = rawBoneOf(vrm, s + n);
      if (node) arms.add(node);
    }
  for (const joint of jointsOf(vrm))
    joint.colliderGroups = joint.colliderGroups.filter(
      (group) => !group.colliders.some((c) => c.parent && arms.has(c.parent)),
    );
}

// The parts of her that hair and skirt hang on, from the hips up.
const trunk = ["hips", "spine", "chest", "upperChest", "neck", "head"];
// How far each of them is tipped over: 0 upright, 1 lying.
function tippedOver(bones: Bones): number[] {
  let q: Quat = still;
  return trunk.map((name) => {
    q = mul(q, bones[name] ?? still);
    return clamp(1 - turned(q, [0, 1, 0])[1], 0, 1);
  });
}
// On which of them a node hangs, by its number in the trunk.
function trunkOf(vrm: VRM) {
  const parts = new Map<Object3D, number>();
  trunk.forEach((name, i) => {
    const node = rawBoneOf(vrm, name);
    if (node) parts.set(node, i);
  });
  return {
    has: (node: Object3D) => parts.has(node),
    under(node: Object3D | null): number | undefined {
      while (node && !parts.has(node)) node = node.parent;
      return node ? parts.get(node) : undefined;
    },
  };
}

// Her hair and her skirt keep their form by themselves while she is upright. The
// further the part of her that they hang on is tipped over, the more they fall
// as cloth does. What keeps off nothing is an ornament and stays as it is.
function soften(vrm: VRM) {
  const parts = trunkOf(vrm);
  const all = jointsOf(vrm)
    .filter((joint) => joint.colliderGroups.length)
    .map(({ bone, settings }) => {
      if (!settings.gravityDir.lengthSq()) {
        settings.gravityDir.set(0, -1, 0);
        settings.gravityPower = 0;
      }
      const { stiffness, gravityPower } = settings;
      return { settings, stiffness, gravityPower, on: parts.under(bone) ?? 0 };
    });
  return (tipped: number[]) => {
    // A skirt lies along her legs, and hair falls where it can.
    for (const { settings, stiffness, gravityPower, on } of all) {
      settings.stiffness = stiffness * (on ? 1 - 0.8 * tipped[on] : 1);
      const falls = on ? 1.3 : 0.45;
      settings.gravityPower = mix(gravityPower, falls, tipped[on]);
    }
  };
}

// Where a skirt begins is held away from her, all around. When she lies, what is
// above her comes down to her legs, and what is below them is not in the floor.
const near = 0.1; // metres
function holdSkirt(vrm: VRM) {
  const parts = trunkOf(vrm);
  const simulated = new Set<Object3D>(jointsOf(vrm).map(({ bone }) => bone));
  const holders = new Map<Object3D, { own: Vector3; from: Quaternion }>();
  for (const bone of simulated) {
    const holder = bone.parent;
    if (!holder?.parent || simulated.has(holder) || parts.has(holder)) continue;
    if (parts.under(holder) !== 0) continue; // it is no skirt
    const around = holder.parent.getWorldQuaternion(new Quaternion());
    holders.set(holder, {
      own: holder.position.clone(),
      from: around.invert(),
    });
  }
  const up = new Vector3();
  return (bones: Bones, tipped: number) => {
    const [x, , z] = turned(back(bones.hips ?? still), [0, 1, 0]);
    for (const [holder, { own, from }] of holders) {
      up.set(x, 0, z).applyQuaternion(from);
      const far = own.dot(up);
      const over = far - clamp(far, -near, near);
      holder.position.copy(own).addScaledVector(up, -over * tipped);
    }
  };
}

// Her hair and her skirt lie on the floor and do not go through it.
function layFloor(vrm: VRM) {
  const shape = new VRMSpringBoneColliderShapePlane({
    normal: new Vector3(0, 1, 0),
  });
  const floor = new VRMSpringBoneCollider(shape);
  vrm.scene.add(floor);
  for (const joint of jointsOf(vrm))
    joint.colliderGroups = [...joint.colliderGroups, { colliders: [floor] }];
}
