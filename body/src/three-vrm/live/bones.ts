// Writes how her bones are turned in a frame to the bones of the model.
import type { VRM } from "@pixiv/three-vrm";
import { mul, still, type Quat } from "../../maths/index.ts";
import type { Frame } from "../../motion/index.ts";
import { boneOf, facingOf, sureBone } from "../human.ts";
import { parents } from "../measure/index.ts";

/** Made while her hips are at rest: that is where they are measured from. */
export function createBones(vrm: VRM): (frame: Frame) => void {
  const flip = facingOf(vrm);
  const hips = sureBone(vrm, "hips");
  const home = hips.position.clone();
  return (frame) => {
    const waiting: Record<string, Quat> = {};
    for (const [name, q] of Object.entries(frame.bones)) {
      const own = mul(waiting[name] ?? still, q);
      const target = boneOf(vrm, name);
      if (!target) {
        // A bone this character does not have hands its turn on.
        for (const [child, parent] of Object.entries(parents))
          if (parent === name) waiting[child] = own;
        continue;
      }
      target.quaternion.set(own[0] * flip, own[1], own[2] * flip, own[3]);
    }
    hips.position.set(
      home.x + frame.hips[0] * flip,
      home.y + frame.hips[1],
      home.z + frame.hips[2] * flip,
    );
  };
}
