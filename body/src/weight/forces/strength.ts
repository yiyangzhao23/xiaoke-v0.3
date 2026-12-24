// How strong, how stiff and how damped the muscles of each joint are. From her
// weight, once; what they do with it is in muscles.ts.
import { add, size, sub } from "../../maths/index.ts";
import { type Body, legged } from "../body/index.ts";

const soft = 0.2; // radians a muscle gives way before it does all it can

/** One number for each part: of the joint that it hangs on. */
export type Strength = {
  readonly strong: Float64Array; // newton metres, at most
  readonly stiff: Float64Array; // newton metres a radian
  readonly damp: Float64Array;
  readonly stands: Float64Array; // the same as damp, in a leg that stands
};

// All joints of a body.
export function strengthOf({
  names,
  parts,
  strength,
  tree,
  n,
}: Body): Strength {
  const { parent } = tree;
  const each = () => new Float64Array(n);
  const [strong, stiff, damp, stands] = [each(), each(), each(), each()];
  names.forEach((name, i) => {
    // How hard it is to turn all that lies beyond a joint, and all before it.
    const on = (k: number): boolean => k === i || (k > 0 && on(parent[k]));
    let [out, rest] = [0, 0];
    parts.forEach((p, k) => {
      const far = size(sub(add(p.at, p.middle), parts[i].at));
      const much = p.across + p.mass * far * far;
      if (on(k)) out += much;
      else rest += much;
    });
    strong[i] = strength[i];
    stiff[i] = strong[i] / soft;
    damp[i] = 1.2 * Math.sqrt(stiff[i] * out);
    // A joint of a leg that stands moves all the rest of her.
    if (legged(name)) stands[i] = 1.2 * Math.sqrt((stiff[i] * rest) / 2);
  });
  return { strong, stiff, damp, stands };
}
