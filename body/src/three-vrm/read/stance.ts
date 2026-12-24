// Reads how she stands from the bones of a VRM character, for the line that
// tells her (rehearsal/stance).
import { Quaternion, Vector3, type PerspectiveCamera } from "three";
import type { VRM } from "@pixiv/three-vrm";
import type { Frame } from "../../motion/index.ts";
import {
  about,
  add,
  degree,
  mul,
  turned,
  type Quat,
  type Vec,
} from "../../maths/index.ts";
import {
  handsAsked,
  describeStance,
  type Stand,
} from "../../rehearsal/index.ts";
import type { Side } from "../../score/index.ts";
import { boneOf, facingOf, sureBone } from "../human.ts";
import type { LiveBody } from "../live/index.ts";

/** The line about her in the frame that was just written. */
export function readStance(
  vrm: VRM,
  live: LiveBody,
  frame: Frame,
  camera: PerspectiveCamera,
): string {
  const { figure } = live;
  vrm.humanoid.normalizedHumanBonesRoot.updateWorldMatrix(true, true);
  const { eyes } = live.asked();
  const face = faceOn(vrm);
  return describeStance({
    ...bodyOn(vrm, figure.reach),
    rest: figure.joint,
    crown: figure.crown - figure.joint.head[1],
    head: {
      front: way(vrm, "head", [0, 0, 1]),
      up: way(vrm, "head", [0, 1, 0]),
    },
    gaze: eyes.gaze
      ? way(vrm, "head", turned(turnOf(frame.gaze), [0, 0, 1]))
      : undefined,
    ...pictureOf(camera),
    ...handsAsked(live, frame),
    holds: live.holds(),
    lids: eyes.lids,
    face,
    fine: "MouthSmileLeft" in face,
    talking: frame.mouth > 0.004,
    doing: live.doing(),
  });
}

// ---- from her bones ------------------------------------------------------------

const joints = ["hips", "neck", "head"].concat(
  ["left", "right"].flatMap((side) =>
    [
      ...["UpperArm", "LowerArm", "Hand"],
      ...["UpperLeg", "LowerLeg", "Foot"],
    ].map((n) => side + n),
  ),
);

const digits = ["Thumb", "Index", "Middle", "Ring", "Little"];
const phalanges = ["Metacarpal", "Proximal", "Intermediate", "Distal"];

function bodyOn(
  vrm: VRM,
  reach: number,
): Pick<Stand, "joint" | "palm" | "fingers" | "turns"> {
  const joint: Record<string, Vec> = {};
  for (const name of joints) {
    // A bone this character does not have is where the measured one was.
    const bone =
      boneOf(vrm, name) ?? boneOf(vrm, "upperChest") ?? boneOf(vrm, "chest");
    if (bone) joint[name] = bone.getWorldPosition(new Vector3()).toArray();
  }
  const palm = (side: Side) => {
    const half = (side === "left" ? 0.5 : -0.5) * reach;
    return add(joint[side + "Hand"], way(vrm, `${side}Hand`, [half, 0, 0]));
  };
  const tips = (side: Side) =>
    digits.flatMap((finger): Vec[] => {
      const bone = boneOf(vrm, `${side}${finger}Distal`);
      return bone ? [bone.getWorldPosition(new Vector3()).toArray()] : [];
    });
  return {
    joint,
    palm: { left: palm("left"), right: palm("right") },
    fingers: { left: tips("left"), right: tips("right") },
    turns: { left: turnsOf(vrm, "left"), right: turnsOf(vrm, "right") },
  };
}

// How the joints of the fingers of a hand are turned.
function turnsOf(vrm: VRM, side: Side): Record<string, Quat> {
  const flip = facingOf(vrm);
  const found: Record<string, Quat> = {};
  for (const finger of digits)
    for (const phalanx of phalanges) {
      const name = side + finger + phalanx;
      const q = boneOf(vrm, name)?.quaternion;
      if (q) found[name] = [q.x * flip, q.y, q.z * flip, q.w];
    }
  return found;
}

// A direction of a bone, from the T pose to how the bone is now.
function way(vrm: VRM, name: "head" | `${Side}Hand`, v: Vec): Vec {
  const flip = facingOf(vrm);
  return new Vector3(v[0] * flip, v[1], v[2] * flip)
    .applyQuaternion(sureBone(vrm, name).getWorldQuaternion(new Quaternion()))
    .toArray();
}

// ---- from the rest -------------------------------------------------------------

const turnOf = ({ turn, up }: Frame["gaze"]): Quat =>
  mul(about([0, 1, 0], turn * degree), about([1, 0, 0], -up * degree));

// How far each shape of her face has moved, but for her lids and her speech.
function faceOn(vrm: VRM): Stand["face"] {
  const face = vrm.expressionManager;
  const shown: Record<string, number> = {};
  for (const name of Object.keys(face?.expressionMap ?? {}))
    if (!/^(aa|ih|ou|ee|oh|blink|look|neutral)/.test(name))
      shown[name] = face?.getValue(name) ?? 0;
  return shown;
}

// Where the player looks from, and what is in the picture.
function pictureOf(camera: PerspectiveCamera): Pick<Stand, "player" | "seen"> {
  const player: Vec = camera.getWorldPosition(new Vector3()).toArray();
  camera.updateMatrixWorld();
  return {
    player,
    seen(p) {
      const { x, y, z } = new Vector3(...p).project(camera);
      // Behind the camera there is no picture.
      return Math.abs(z) <= 1 ? [x, y] : [Infinity, Infinity];
    },
  };
}
