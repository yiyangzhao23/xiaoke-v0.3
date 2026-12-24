// Puts her body on a VRM character. It writes the standard bones before the
// character's own update, so her hair and skirt answer to what she does. Each
// part of the character has a file of its own; here they are put together.
import { Vector3, type Object3D } from "three";
import type { VRM } from "@pixiv/three-vrm";
import type { Figure } from "../../figure/index.ts";
import { createMotion, type Frame, type Motion } from "../../motion/index.ts";
import type { Window } from "../../view/index.ts";
import { thingsOf, type FigureMap, type Worn } from "../../wears/index.ts";
import { createAlive, type Alive } from "../../weight/index.ts";
import { measure } from "../measure/index.ts";
import { createHeld } from "../things/index.ts";
import { createBones } from "./bones.ts";
import { createCloth } from "./cloth.ts";
import { createEyes } from "./eyes.ts";
import { createFace } from "./face.ts";
import { addSafetyShorts } from "./safety-shorts.ts";
import { momentsOf, type Taken, type Trial } from "./trial.ts";

/** Her movements (motion), and what can be done with them on the model. */
export type LiveBody = Motion & {
  figure: Figure;
  things: Worn[];
  /** Milliseconds of the last frame: { means, weighs }. */
  spent: Alive["spent"];
  dispose(): void;
  /** A frame of another body of the same figure, in place of her own. */
  show(frame: Frame): void;
  /** One frame. seconds is any steady clock, through the window she is seen in. */
  pose(seconds: number, camera?: Object3D, through?: Window): Frame;
  /** What she looks like, for a picture: now, or doing a line that she only tries. */
  rehearse(line?: unknown): Promise<Trial>;
};

/** map says what she has on her; without it no hand can be sent to that. */
export function createLiveBody(
  vrm: VRM,
  map?: FigureMap,
  seed?: number,
): LiveBody {
  const figure = measure(vrm);
  // A thing on a bone that was not measured, like a toe, is no place.
  const things = map ? thingsOf(map, figure.joint) : [];
  const motion = createMotion(figure, seed, things);
  // How she means to be, and what comes of it with her weight.
  const alive = createAlive(figure, motion, {
    says: (what) => console.warn(what),
    clock: () => performance.now(),
  });

  const bones = createBones(vrm);
  const eyes = createEyes(vrm);
  const face = createFace(vrm);
  const cloth = createCloth(vrm);
  const held = createHeld();
  const shorts = addSafetyShorts(vrm);
  vrm.scene.parent?.add(held.object);

  function write(frame: Frame) {
    cloth(frame.bones);
    held.show(frame.held);
    bones(frame);
    eyes(frame.gaze);
    face(frame);
  }
  // One pose as it is, without time passing for her hair and skirt.
  function hold(frame: Frame) {
    write(frame);
    vrm.humanoid.update();
    vrm.lookAt?.update(0);
    vrm.expressionManager?.update();
    vrm.nodeConstraintManager?.update();
  }

  const from = new Vector3();
  let present: Frame | undefined;
  const resume: Taken = () => {
    if (present) hold(present);
    return present?.ground;
  };
  return {
    ...motion,
    ...{ figure, things },
    spent: alive.spent,
    dispose() {
      held.dispose();
      shorts.dispose();
    },
    show: write,
    pose(seconds, camera, through) {
      if (camera) {
        camera.getWorldPosition(from);
        motion.watch([from.x, from.y, from.z], through);
      }
      present = alive.frame(seconds);
      write(present);
      return present;
    },
    async rehearse(line) {
      const rest = { resume, done() {} };
      if (line === undefined) return { poses: [resume], ...rest, cannot: [] };
      const { frames, cannot } = await momentsOf(line, { figure, things });
      const poses = frames.map((frame) => () => {
        hold(frame);
        return frame.ground;
      });
      return { poses, ...rest, cannot };
    },
  };
}
