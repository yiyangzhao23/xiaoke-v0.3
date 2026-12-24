// How her hands are held when nobody says it all: her arms folded, an arm held out for
// the other hand, and how her arms lie when she does. Only data; when it is used,
// asks.ts says.
import type { Vec } from "../maths/index.ts";
import type { Hand, Lies, Place, Side } from "../score/index.ts";

const fold = (y: number, z: number): Place => ({
  ...{ on: "chest", at: [-0.42, y, z], free: false },
  ...{ palm: [0.2, -0.3, -1], tips: [-1, 0.15, 0], elbow: [0.7, -0.7, 0.3] },
});
// The right one lies over the left one.
export const armsFolded: Readonly<Record<Side, Place>> = {
  left: fold(-0.95, 0.95),
  right: fold(-0.75, 1.2),
};

// An arm held out before her, for the other hand to get to.
const held: Hand = {
  at: { on: "chest", at: [0.3, -0.75, 1.15], free: false },
  palm: [-0.5, -1, 0],
  tips: [-1, 0, 0.35],
};
const shown = (at: Place, fingers?: Hand["fingers"]): Hand => ({
  at: at.part === "palm" ? at : { ...at, part: "palm" },
  fingers: fingers?.meets
    ? fingers
    : {
        straight: [0.9, 1, 1, 1, 1],
        ...{ fan: 0.1, pinch: 0, hook: 0, opposed: 0, sign: false },
      },
  touch: fingers?.meets ? undefined : at.part,
});
// What a hand does that the other one goes to, with these fingers.
export const offered = (at: Place, fingers?: Hand["fingers"]): Hand =>
  at.on === "bone" ? held : shown(at, fingers);

// When she lies: beside her, before her, or under her shoulder with her weight on it.
const onFloor = (out: number, ahead: number, elbow: Vec, tips: Vec): Place => ({
  ...{ on: "floor", at: [out, 0, ahead], free: false, touch: "palm" },
  ...{ palm: [0, -1, 0], tips, elbow },
});
export const laid = (lies: Lies, side: Side): Place =>
  lies === "back"
    ? onFloor(0.45, 1.6, [1, 0.1, 0], [0.15, 0, 1])
    : lies === "front"
      ? onFloor(-0.15, 1, [0.6, -1, 0], [-0.3, 0, 1])
      : lies === side
        ? onFloor(0.25, 1, [0, -1, 0], [0.2, 0, 1])
        : onFloor(0.1, 1.25, [1, 0.4, 0.2], [0, 0, 1]);
// On her way there they are close to her.
export const close: Place = {
  ...{ on: "chest", at: [0.45, -1.15, 0.75], free: false },
  ...{ palm: [-1, 0, -0.3], tips: [-0.2, 0, 1], elbow: [1, -0.6, -0.2] },
};
