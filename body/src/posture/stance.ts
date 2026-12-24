// Her trunk and hips from the few numbers of a stance: how the pelvis tips and how
// the back shares the rest. What carries her hips is worked out by legs.
import { back, mul } from "../maths/index.ts";
import { angles, type Shape } from "../figure/index.ts";
import type { Legs } from "../legs/index.ts";
import type { Posture } from "./types.ts";

// Gives what puts her into a stance: Posture says how it is used.
export const createStance =
  ({ W, grow }: Shape, legs: Legs): Posture["stance"] =>
  ({ lean, side: aside, turn, out, ...rest }, frame) => {
    const roll = (rest.bias / W) * 16 + rest.hips * 14;
    const pelvis = angles(-(lean * 0.34), turn * 0.28, aside * 0.1 - roll);
    // The back takes up what the pelvis does and shares the rest.
    const upright = mul(
      back(pelvis),
      angles(-(lean * 0.34), turn * 0.28, aside * 0.1),
    );
    const trunk = (moreLean = 0, moreSide = 0) => {
      const [ahead, tilt] = [lean + moreLean, aside + moreSide];
      grow(
        "spine",
        "hips",
        mul(upright, angles(-ahead * 0.24, turn * 0.22, tilt * 0.35)),
      );
      grow(
        "chest",
        "spine",
        angles(-ahead * 0.22 - out * -0.4, turn * 0.25, tilt * 0.3),
      );
      grow(
        "upperChest",
        "chest",
        angles(-ahead * 0.2 - out * -0.6, turn * 0.25, tilt * 0.25),
      );
    };
    const bowed = mul(angles(-rest.bow, 0, 0), pelvis);
    const hips = { ...rest, turn: bowed, trunk };
    if (frame) legs.frame(frame.t, frame.dt, hips);
    else legs.then(hips);
  };
