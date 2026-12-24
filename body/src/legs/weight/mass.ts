// Where the middle of her mass is, from where every part of her is. What each part
// weighs is in ../../figure/weight.ts; what carries it, in balance.ts.
import {
  add,
  between,
  sub,
  times,
  turned,
  zero,
  type Vec,
} from "../../maths/index.ts";
import type { At, Shape, weigh } from "../../figure/index.ts";
import { sides } from "../rests/index.ts";

export type Weighed = ReturnType<typeof weigh>;
export type Mass = {
  middle: () => Vec;
  // Standing straight, that is how far before her ankles it is.
  ahead: number;
  // Takes up where her arms are; their unrest does not shake her.
  weighArms: (dt: number) => void;
};

// The middle of her mass, for the body as it is whenever it is asked for.
export function createMass({ J, body }: Shape, weight: Weighed): Mass {
  const parts = weight.names.map((name, i) => ({ name, ...weight.parts[i] }));
  const armParts = parts.filter(({ name }) => /Arm|Hand/.test(name));
  const armMass = armParts.reduce((sum, { mass }) => sum + mass, 0) / 2;
  // Her arms are where the last frame left them, each from its shoulder.
  const arms: Record<"left" | "right", Vec> = { left: zero, right: zero };
  // What sits on her chest goes with it here.
  const top = (p: Vec) =>
    add(body.upperChest.p, turned(body.upperChest.q, sub(p, J.upperChest)));
  const on = ({ p, q }: At, local: Vec) => add(p, turned(q, local));
  function middle(): Vec {
    let sum: Vec = zero;
    for (const { name, mass, middle } of parts) {
      if (/Arm|Hand/.test(name)) continue;
      const at = /neck|head|Shoulder/.test(name)
        ? top(add(J[name], middle))
        : on(body[name], middle);
      sum = add(sum, times(at, mass));
    }
    for (const side of sides)
      sum = add(
        sum,
        times(add(top(J[side + "UpperArm"]), arms[side]), armMass),
      );
    return times(sum, 1 / weight.weight);
  }
  for (const n of Object.keys(J)) body[n] ??= { p: J[n], q: [0, 0, 0, 1] };
  return {
    middle,
    ahead: middle()[2] - J.leftFoot[2],
    weighArms(dt) {
      for (const side of sides) {
        let sum: Vec = zero;
        for (const { name, mass, middle } of armParts)
          if (name.startsWith(side))
            sum = add(sum, times(on(body[name], middle), mass / armMass));
        const off = sub(sum, top(J[side + "UpperArm"]));
        arms[side] = between(arms[side], off, 1 - Math.exp(-6 * dt));
      }
    },
  };
}
